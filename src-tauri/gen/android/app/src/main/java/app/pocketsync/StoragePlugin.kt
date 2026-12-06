package app.pocketsync

import android.Manifest
import android.app.Activity
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.Settings
import androidx.activity.result.ActivityResult
import androidx.core.app.ActivityCompat
import androidx.core.content.ContextCompat
import app.tauri.annotation.ActivityCallback
import app.tauri.annotation.Command
import app.tauri.annotation.TauriPlugin
import app.tauri.plugin.Invoke
import app.tauri.plugin.JSObject
import app.tauri.plugin.Plugin

/**
 * All-files access and the folder picker. The Rust side turns the picked tree URI into a
 * /storage path, which all-files access lets it read and write directly.
 */
@TauriPlugin
class StoragePlugin(private val activity: Activity) : Plugin(activity) {
  private fun hasAllFilesAccess(): Boolean {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
      return Environment.isExternalStorageManager()
    }
    return ContextCompat.checkSelfPermission(activity, Manifest.permission.WRITE_EXTERNAL_STORAGE) ==
      PackageManager.PERMISSION_GRANTED
  }

  private fun resolveAccess(invoke: Invoke) {
    val result = JSObject()
    result.put("granted", hasAllFilesAccess())
    invoke.resolve(result)
  }

  @Command
  fun requestAllFilesAccess(invoke: Invoke) {
    if (hasAllFilesAccess()) {
      resolveAccess(invoke)
      return
    }
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R) {
      ActivityCompat.requestPermissions(
        activity,
        arrayOf(Manifest.permission.READ_EXTERNAL_STORAGE, Manifest.permission.WRITE_EXTERNAL_STORAGE),
        0
      )
      resolveAccess(invoke)
      return
    }
    val intent = Intent(
      Settings.ACTION_MANAGE_APP_ALL_FILES_ACCESS_PERMISSION,
      Uri.parse("package:${activity.packageName}")
    )
    startActivityForResult(invoke, intent, "allFilesAccessResult")
  }

  @ActivityCallback
  fun allFilesAccessResult(invoke: Invoke, result: ActivityResult) {
    resolveAccess(invoke)
  }

  @Command
  fun pickFolder(invoke: Invoke) {
    val intent = Intent(Intent.ACTION_OPEN_DOCUMENT_TREE)
    startActivityForResult(invoke, intent, "pickFolderResult")
  }

  @ActivityCallback
  fun pickFolderResult(invoke: Invoke, result: ActivityResult) {
    val picked = JSObject()
    val uri = if (result.resultCode == Activity.RESULT_OK) result.data?.data else null
    picked.put("uri", uri?.toString())
    invoke.resolve(picked)
  }
}
