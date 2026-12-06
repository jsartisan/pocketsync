#include <stdio.h>
#include <string.h>

#include "rc_hash.h"

/* File access lives in Rust, so a ROM on an Android USB drive, which has no path apps can
 * open, is read the same way as one on a desktop disk. */
extern void* pocketsync_file_open(const char* path_utf8);
extern void pocketsync_file_seek(void* file_handle, int64_t offset, int origin);
extern int64_t pocketsync_file_tell(void* file_handle);
extern size_t pocketsync_file_read(void* file_handle, void* buffer, size_t requested_bytes);
extern void pocketsync_file_close(void* file_handle);

void pocketsync_rc_install_filereader(void)
{
  rc_hash_filereader_t reader;
  reader.open = pocketsync_file_open;
  reader.seek = pocketsync_file_seek;
  reader.tell = pocketsync_file_tell;
  reader.read = pocketsync_file_read;
  reader.close = pocketsync_file_close;
  rc_hash_init_custom_filereader(&reader);
}

static void capture_error(const char* message, const rc_hash_iterator_t* iterator)
{
  char* error = (char*)iterator->userdata;
  if (error[0] == '\0')
    snprintf(error, 256, "%s", message);
}

/* Hashes `buffer` when given, otherwise the file at `path`. The path's extension picks the
 * algorithm for consoles with several. On failure, returns 0 and leaves rcheevos' message
 * in `error` (256 bytes). */
int pocketsync_rc_hash(char hash[33], uint32_t console_id, const char* path,
                       const uint8_t* buffer, size_t buffer_size, char error[256])
{
  rc_hash_iterator_t iterator;
  int result;

  error[0] = '\0';
  rc_hash_initialize_iterator(&iterator, path, buffer, buffer_size);
  iterator.userdata = error;
  iterator.callbacks.error_message = capture_error;
  result = rc_hash_generate(hash, console_id, &iterator);
  rc_hash_destroy_iterator(&iterator);
  return result;
}
