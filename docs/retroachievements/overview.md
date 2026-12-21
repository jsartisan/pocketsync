# RetroAchievements

[RetroAchievements](https://retroachievements.org) is a community project that adds achievements to classic games. Pokketsync integrates with it in two ways:

**Game identification**: when you import ROMs, Pokketsync hashes your files and looks them up against the RetroAchievements database to match them to the correct game. This is how it pulls in game names and metadata automatically. Pokketsync uses the [rcheevos](https://github.com/RetroAchievements/rcheevos) library, built into the app, to compute hashes using the same logic as the official RetroAchievements clients, so game matching is as accurate as it gets.

**Achievement progress**: once you've linked your RetroAchievements account, you can see achievement stats for any game right inside Pokketsync. Open a game and you'll see how many achievements it has and how many you've unlocked.

## Privacy

Pokketsync only sends the RetroAchievements API what it needs to look up game info and your achievement data. Your ROM files are never uploaded anywhere.

Your API key is saved in your operating system's keychain (Keychain on macOS, Credential Manager on Windows, and the Secret Service on Linux). Pokketsync never stores it in plain text.

For everything else Pokketsync connects to, see [Where does Pokketsync store its data?](/reference/faq#where-does-pokketsync-store-its-data)

## Setting it up

See [Setup](/retroachievements/setup) for how to link your account.
