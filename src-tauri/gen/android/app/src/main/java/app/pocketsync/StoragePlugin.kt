package app.pocketsync

import android.Manifest
import android.app.Activity
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.DocumentsContract
import android.provider.Settings
import androidx.activity.result.ActivityResult
import androidx.core.app.ActivityCompat
import androidx.core.content.ContextCompat
import app.tauri.annotation.ActivityCallback
import app.tauri.annotation.Command
import app.tauri.annotation.InvokeArg
import app.tauri.annotation.TauriPlugin
import app.tauri.plugin.Invoke
import app.tauri.plugin.JSArray
import app.tauri.plugin.JSObject
import app.tauri.plugin.Plugin

@InvokeArg
class DocumentArgs {
  lateinit var docId: String
  var mode: String? = null
}

/**
 * All-files access, the folder picker, and file access on volumes apps have no path to.
 *
 * Android mounts a USB drive without making it visible to apps, so the Rust side can't open
 * /storage/<volume id> even with all-files access. It sends the external-storage document id
 * instead ("6864-D0A8:Emulation/roms"), and these commands reach it through the tree the user
 * granted in the picker.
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
    if (uri != null) {
      // Keeps the grant across restarts, so syncing later can still read the drive.
      val flags = Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_WRITE_URI_PERMISSION
      try {
        activity.contentResolver.takePersistableUriPermission(uri, flags)
      } catch (ex: SecurityException) {
        activity.contentResolver.takePersistableUriPermission(uri, Intent.FLAG_GRANT_READ_URI_PERMISSION)
      }
    }
    picked.put("uri", uri?.toString())
    invoke.resolve(picked)
  }

  /** The document's URI under a granted tree that contains it. */
  private fun documentUri(docId: String): Uri {
    for (permission in activity.contentResolver.persistedUriPermissions) {
      val tree = permission.uri
      if (tree.authority != EXTERNAL_STORAGE || !DocumentsContract.isTreeUri(tree)) continue
      val root = DocumentsContract.getTreeDocumentId(tree)
      val inside = docId == root ||
        docId.startsWith(if (root.endsWith(":")) root else "$root/")
      if (inside) return DocumentsContract.buildDocumentUriUsingTree(tree, docId)
    }
    throw IllegalStateException("Pocketsync has no access to $docId. Pick the folder again.")
  }

  private fun run(invoke: Invoke, body: (DocumentArgs) -> JSObject) {
    try {
      invoke.resolve(body(invoke.parseArgs(DocumentArgs::class.java)))
    } catch (ex: Exception) {
      invoke.reject(ex.message ?: ex.toString())
    }
  }

  @Command
  fun listDir(invoke: Invoke) = run(invoke) { args ->
    val parent = documentUri(args.docId)
    val children = DocumentsContract.buildChildDocumentsUriUsingTree(parent, args.docId)
    val names = JSArray()
    activity.contentResolver.query(
      children,
      arrayOf(DocumentsContract.Document.COLUMN_DISPLAY_NAME),
      null,
      null,
      null
    )?.use { cursor ->
      while (cursor.moveToNext()) names.put(cursor.getString(0))
    } ?: throw IllegalStateException("Could not list ${args.docId}")
    val result = JSObject()
    result.put("names", names)
    result
  }

  @Command
  fun stat(invoke: Invoke) = run(invoke) { args ->
    val result = JSObject()
    result.put("exists", false)
    result.put("isDir", false)
    result.put("size", 0)
    val uri = documentUri(args.docId)
    try {
      activity.contentResolver.query(
        uri,
        arrayOf(DocumentsContract.Document.COLUMN_MIME_TYPE, DocumentsContract.Document.COLUMN_SIZE),
        null,
        null,
        null
      )?.use { cursor ->
        if (cursor.moveToFirst()) {
          result.put("exists", true)
          result.put("isDir", cursor.getString(0) == DocumentsContract.Document.MIME_TYPE_DIR)
          result.put("size", if (cursor.isNull(1)) 0 else cursor.getLong(1))
        }
      }
    } catch (ex: java.io.FileNotFoundException) {
    } catch (ex: IllegalArgumentException) {
    }
    result
  }

  @Command
  fun openFile(invoke: Invoke) = run(invoke) { args ->
    val descriptor = activity.contentResolver.openFileDescriptor(documentUri(args.docId), args.mode ?: "r")
      ?: throw IllegalStateException("Could not open ${args.docId}")
    val result = JSObject()
    result.put("fd", descriptor.detachFd())
    result
  }

  @Command
  fun deleteFile(invoke: Invoke) = run(invoke) { args ->
    DocumentsContract.deleteDocument(activity.contentResolver, documentUri(args.docId))
    JSObject()
  }

  companion object {
    private const val EXTERNAL_STORAGE = "com.android.externalstorage.documents"
  }
}
