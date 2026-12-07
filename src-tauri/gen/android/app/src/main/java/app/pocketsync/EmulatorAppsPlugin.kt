package app.pocketsync

import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.ClipData
import android.content.ComponentName
import android.content.Intent
import android.content.pm.PackageInfo
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.SystemClock
import android.provider.DocumentsContract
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
  var activities: Array<String> = emptyArray()
  var action: String? = null
  var category: String? = null
  var data: String? = null
  var extras: Map<String, String> = emptyMap()
  var boolExtras: Map<String, Boolean> = emptyMap()
  var clearTask: Boolean = false
  var readPermission: String? = null
  lateinit var romPath: String
}

@InvokeArg
class AppFileArg {
  lateinit var from: String
  lateinit var to: String
}

@InvokeArg
class PushArgs {
  lateinit var authority: String
  lateinit var files: Array<AppFileArg>
}

@InvokeArg
class PackageArgs {
  lateinit var packageName: String
}

private const val BOUNCE_WINDOW_MS = 2_000L

/**
 * Emulator apps on this phone: which are installed, installing an official APK through Android's
 * own installer, and opening an app's Play Store page.
 */
@TauriPlugin
class EmulatorAppsPlugin(private val activity: Activity) : Plugin(activity) {
  private var pendingApk: String? = null
  private var pendingPush: PushArgs? = null

  private fun packageInfo(packageName: String): PackageInfo? =
    try {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
        activity.packageManager.getPackageInfo(packageName, PackageManager.PackageInfoFlags.of(0))
      } else {
        @Suppress("DEPRECATION")
        activity.packageManager.getPackageInfo(packageName, 0)
      }
    } catch (_: PackageManager.NameNotFoundException) {
      null
    }

  /** The installed packages among those asked about, each with its version name when it has one. */
  @Command
  fun installedPackages(invoke: Invoke) {
    val args = invoke.parseArgs(PackagesArgs::class.java)
    val installed = JSArray()
    val versions = JSObject()
    for (name in args.packages) {
      val info = packageInfo(name) ?: continue
      installed.put(name)
      info.versionName?.let { versions.put(name, it) }
    }
    val result = JSObject()
    result.put("installed", installed)
    result.put("versions", versions)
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
   * or from an extra. An app without `readPermission` can't read the game, so it opens on its
   * own screen instead, where it asks for the permission.
   */
  @Command
  fun launch(invoke: Invoke) {
    val args = invoke.parseArgs(LaunchArgs::class.java)
    val permission = args.readPermission
    if (permission != null && openUnlessGranted(args.packageName, permission)) {
      invoke.resolve(JSObject().put("opened", "app"))
      return
    }
    val romUri = FileProvider.getUriForFile(
      activity,
      "${activity.packageName}.fileprovider",
      File(args.romPath)
    )
    val fill = { value: String -> value.replace("{romUri}", romUri.toString()) }
    val component = args.activities
      .map { ComponentName(args.packageName, it) }
      .firstOrNull { candidate ->
        try {
          activity.packageManager.getActivityInfo(candidate, 0)
          true
        } catch (_: PackageManager.NameNotFoundException) {
          false
        }
      }
    if (component == null) {
      invoke.reject("The emulator app isn't installed, or this version opens games differently.")
      return
    }
    val intent = Intent().apply {
      this.component = component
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
      bounce = Bounce(intent, SystemClock.elapsedRealtime())
      invoke.resolve(JSObject().put("opened", "game"))
    } catch (error: ActivityNotFoundException) {
      invoke.reject("The emulator app isn't installed.")
    } catch (error: SecurityException) {
      invoke.reject(error.message ?: "Android didn't let Pocketsync start the emulator.")
    }
  }

  private class Bounce(val intent: Intent, val at: Long)

  private var bounce: Bounce? = null

  /**
   * An emulator still running in the background can drop a new game and close itself, which
   * brings Pocketsync straight back. Its next start is fresh, so send the game once more.
   */
  override fun onResume() {
    val last = bounce ?: return
    bounce = null
    if (SystemClock.elapsedRealtime() - last.at > BOUNCE_WINDOW_MS) return
    try {
      activity.startActivity(last.intent)
    } catch (_: RuntimeException) {
    }
  }

  /** Opens the app on its own screen, where it asks for `permission`, unless it already has it. */
  private fun openUnlessGranted(packageName: String, permission: String): Boolean {
    val manager = activity.packageManager
    if (manager.checkPermission(permission, packageName) == PackageManager.PERMISSION_GRANTED) return false
    val app = manager.getLaunchIntentForPackage(packageName) ?: return false
    activity.startActivity(app.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    return true
  }

  /** Opens the app so it asks for the permission it reads games with. Resolves whether it opened. */
  @Command
  fun openApp(invoke: Invoke) {
    val args = invoke.parseArgs(PackageArgs::class.java)
    val app = activity.packageManager.getLaunchIntentForPackage(args.packageName)
    if (app == null) {
      invoke.reject("The app isn't installed.")
      return
    }
    activity.startActivity(app.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    invoke.resolve()
  }

  private fun grantedTree(authority: String): Uri? =
    activity.contentResolver.persistedUriPermissions
      .firstOrNull { it.isWritePermission && it.uri.authority == authority }
      ?.uri

  /**
   * Copies files into an app's own folder through the documents provider it shares it with. The
   * first time, Android's folder picker opens on that folder and the user allows Pocketsync in.
   */
  @Command
  fun pushToApp(invoke: Invoke) {
    val args = invoke.parseArgs(PushArgs::class.java)
    val tree = grantedTree(args.authority)
    if (tree != null) {
      push(invoke, tree, args)
      return
    }
    pendingPush = args
    val intent = Intent(Intent.ACTION_OPEN_DOCUMENT_TREE).apply {
      putExtra(
        DocumentsContract.EXTRA_INITIAL_URI,
        DocumentsContract.buildDocumentUri(args.authority, "root/")
      )
      addFlags(
        Intent.FLAG_GRANT_READ_URI_PERMISSION or
          Intent.FLAG_GRANT_WRITE_URI_PERMISSION or
          Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION
      )
    }
    startActivityForResult(invoke, intent, "appFolderResult")
  }

  @ActivityCallback
  fun appFolderResult(invoke: Invoke, result: ActivityResult) {
    val args = pendingPush
    pendingPush = null
    val tree = result.data?.data
    if (args == null || result.resultCode != Activity.RESULT_OK || tree == null) {
      invoke.reject("Pocketsync needs the emulator's folder to give it your system files.")
      return
    }
    if (tree.authority != args.authority) {
      invoke.reject("That's another app's folder. Pick the emulator's own folder.")
      return
    }
    activity.contentResolver.takePersistableUriPermission(
      tree,
      Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_WRITE_URI_PERMISSION
    )
    push(invoke, tree, args)
  }

  private data class Child(val docId: String, val isDir: Boolean, val size: Long)

  private fun children(tree: Uri, docId: String): MutableMap<String, Child> {
    val found = mutableMapOf<String, Child>()
    val uri = DocumentsContract.buildChildDocumentsUriUsingTree(tree, docId)
    val columns = arrayOf(
      DocumentsContract.Document.COLUMN_DOCUMENT_ID,
      DocumentsContract.Document.COLUMN_DISPLAY_NAME,
      DocumentsContract.Document.COLUMN_MIME_TYPE,
      DocumentsContract.Document.COLUMN_SIZE
    )
    activity.contentResolver.query(uri, columns, null, null, null)?.use { cursor ->
      while (cursor.moveToNext()) {
        val isDir = cursor.getString(2) == DocumentsContract.Document.MIME_TYPE_DIR
        found[cursor.getString(1)] = Child(cursor.getString(0), isDir, cursor.getLong(3))
      }
    }
    return found
  }

  private fun push(invoke: Invoke, tree: Uri, args: PushArgs) {
    Thread {
      try {
        val listings = mutableMapOf<String, MutableMap<String, Child>>()
        val listing = { docId: String -> listings.getOrPut(docId) { children(tree, docId) } }
        val resolver = activity.contentResolver
        var written = 0
        for (file in args.files) {
          val parts = file.to.split('/').filter { it.isNotEmpty() }
          var parent = DocumentsContract.getTreeDocumentId(tree)
          for (dir in parts.dropLast(1)) {
            val existing = listing(parent)[dir]
            parent = if (existing != null && existing.isDir) {
              existing.docId
            } else {
              val created = DocumentsContract.createDocument(
                resolver,
                DocumentsContract.buildDocumentUriUsingTree(tree, parent),
                DocumentsContract.Document.MIME_TYPE_DIR,
                dir
              ) ?: throw IllegalStateException("Couldn't create $dir")
              val id = DocumentsContract.getDocumentId(created)
              listing(parent)[dir] = Child(id, true, 0)
              id
            }
          }
          val name = parts.last()
          val source = File(file.from)
          val existing = listing(parent)[name]
          if (existing != null && !existing.isDir && existing.size == source.length()) continue
          val target = if (existing != null && !existing.isDir) {
            DocumentsContract.buildDocumentUriUsingTree(tree, existing.docId)
          } else {
            DocumentsContract.createDocument(
              resolver,
              DocumentsContract.buildDocumentUriUsingTree(tree, parent),
              "application/octet-stream",
              name
            ) ?: throw IllegalStateException("Couldn't create $name")
          }
          resolver.openOutputStream(target, "wt").use { output ->
            source.inputStream().use { input -> input.copyTo(output!!) }
          }
          listing(parent)[name] = Child(DocumentsContract.getDocumentId(target), false, source.length())
          written++
        }
        val done = JSObject()
        done.put("written", written)
        invoke.resolve(done)
      } catch (error: Exception) {
        invoke.reject(error.message ?: "Couldn't copy into the emulator's folder.")
      }
    }.start()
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
