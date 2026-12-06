#include <stdio.h>
#include <string.h>

#include "rc_hash.h"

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
