package app.pocketsync

import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.ClipData
import android.content.ComponentName
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.provider.Settings
import androidx.activity.result.ActivityResult
import androidx.core.content.FileProvider
import app.tauri.annotation.ActivityCallback
import app.tauri.annotation.Command
import app.tauri.annotation.InvokeArg
import app.tauri.annotation.TauriPlugin
import app.tauri.plugin.Invoke
import app.tauri.plugin.JSArray
import app.tauri.plugin.JSObject
import app.tauri.plugin.Plugin
import java.io.File

@InvokeArg
class PackagesArgs {
  lateinit var packages: Array<String>
}

@InvokeArg
class ApkArgs {
  lateinit var path: String
}

@InvokeArg
class LaunchArgs {
  lateinit var packageName: String
  lateinit var activity: String
  var action: String? = null
  var category: String? = null
  var data: String? = null
  var extras: Map<String, String> = emptyMap()
  var boolExtras: Map<String, Boolean> = emptyMap()
  var clearTask: Boolean = false
  lateinit var romPath: String
}

@InvokeArg
class PackageArgs {
  lateinit var packageName: String
}

/**
 * Emulator apps on this phone: which are installed, installing an official APK through Android's
 * own installer, and opening an app's Play Store page.
 */
@TauriPlugin
class EmulatorAppsPlugin(private val activity: Activity) : Plugin(activity) {
  private var pendingApk: String? = null

  private fun isInstalled(packageName: String): Boolean =
    try {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
        activity.packageManager.getPackageInfo(packageName, PackageManager.PackageInfoFlags.of(0))
      } else {
        @Suppress("DEPRECATION")
        activity.packageManager.getPackageInfo(packageName, 0)
      }
      true
    } catch (_: PackageManager.NameNotFoundException) {
      false
    }

  @Command
  fun installedPackages(invoke: Invoke) {
    val args = invoke.parseArgs(PackagesArgs::class.java)
    val installed = JSArray()
    for (name in args.packages) {
      if (isInstalled(name)) installed.put(name)
    }
    val result = JSObject()
    result.put("installed", installed)
    invoke.resolve(result)
  }

  private fun canInstallApks(): Boolean =
    Build.VERSION.SDK_INT < Build.VERSION_CODES.O || activity.packageManager.canRequestPackageInstalls()

  /** Opens Android's installer for the APK and resolves once the user leaves it. */
  @Command
  fun installApk(invoke: Invoke) {
    val args = invoke.parseArgs(ApkArgs::class.java)
    if (!canInstallApks()) {
      pendingApk = args.path
      val settings = Intent(
        Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
        Uri.parse("package:${activity.packageName}")
      )
      startActivityForResult(invoke, settings, "unknownSourcesResult")
      return
    }
    openInstaller(invoke, args.path)
  }

  @ActivityCallback
  fun unknownSourcesResult(invoke: Invoke, result: ActivityResult) {
    val path = pendingApk
    pendingApk = null
    if (path == null || !canInstallApks()) {
      invoke.reject("Allow Pocketsync to install apps, then try again.")
      return
    }
    openInstaller(invoke, path)
  }

  private fun openInstaller(invoke: Invoke, path: String) {
    val uri = FileProvider.getUriForFile(activity, "${activity.packageName}.fileprovider", File(path))
    @Suppress("DEPRECATION")
    val intent = Intent(Intent.ACTION_INSTALL_PACKAGE).apply {
      setDataAndType(uri, "application/vnd.android.package-archive")
      addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
      putExtra(Intent.EXTRA_RETURN_RESULT, true)
    }
    startActivityForResult(invoke, intent, "installerResult")
  }

  @ActivityCallback
  fun installerResult(invoke: Invoke, result: ActivityResult) {
    val done = JSObject()
    done.put("confirmed", result.resultCode == Activity.RESULT_OK)
    invoke.resolve(done)
  }

  /**
   * Starts the emulator on a game. `{romUri}` becomes a content URI for the game file, granted
   * through the intent's clip data so it reaches the app whether it reads the URI from the data
   * or from an extra.
   */
  @Command
  fun launch(invoke: Invoke) {
    val args = invoke.parseArgs(LaunchArgs::class.java)
    val romUri = FileProvider.getUriForFile(
      activity,
      "${activity.packageName}.fileprovider",
      File(args.romPath)
    )
    val fill = { value: String -> value.replace("{romUri}", romUri.toString()) }
    val intent = Intent().apply {
      component = ComponentName(args.packageName, args.activity)
      args.action?.let { action = it }
      args.category?.let { addCategory(it) }
      args.data?.let { data = Uri.parse(fill(it)) }
      for ((key, value) in args.extras) putExtra(key, fill(value))
      for ((key, value) in args.boolExtras) putExtra(key, value)
      clipData = ClipData.newRawUri("", romUri)
      addFlags(
        Intent.FLAG_ACTIVITY_NEW_TASK or
          Intent.FLAG_GRANT_READ_URI_PERMISSION or
          Intent.FLAG_GRANT_WRITE_URI_PERMISSION
      )
      if (args.clearTask) {
        addFlags(Intent.FLAG_ACTIVITY_CLEAR_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)
      }
    }
    try {
      activity.startActivity(intent)
      invoke.resolve(JSObject())
    } catch (error: ActivityNotFoundException) {
      invoke.reject("The emulator app isn't installed.")
    } catch (error: SecurityException) {
      invoke.reject(error.message ?: "Android didn't let Pocketsync start the emulator.")
    }
  }

  @Command
  fun openPlayStore(invoke: Invoke) {
    val args = invoke.parseArgs(PackageArgs::class.java)
    val market = Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=${args.packageName}"))
    try {
      activity.startActivity(market)
    } catch (_: ActivityNotFoundException) {
      activity.startActivity(
        Intent(Intent.ACTION_VIEW, Uri.parse("https://play.google.com/store/apps/details?id=${args.packageName}"))
      )
    }
    invoke.resolve(JSObject())
  }
}
