# Push keys

Put the keys for sending push messages in this folder. Git ignores everything here but this file. They belong on a server only: never put them in the app, a chat or a commit.

| File                   | From                                                                                       |
| ---------------------- | ------------------------------------------------------------------------------------------ |
| `AuthKey_<key id>.p8`  | Apple Developer account → Certificates, Identifiers & Profiles → Keys, with APNs turned on |
| `service-account.json` | Firebase console → Project settings → Service accounts → Generate new private key          |

Keep the name Apple gives the key: the server reads the key's id from it. `GET /api/push` shows which services are ready.
