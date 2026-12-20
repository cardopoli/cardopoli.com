# Dropbox folders: galleries and playlists

Single Dropbox **files** (an image, a PDF, an audio file) work straight away: paste the share link.

A **folder** (a gallery of every photo in it, or a playlist of every track) needs the site to ask Dropbox what's
inside. That takes a Dropbox "app" of your own and three secrets on your site's worker. About 15 minutes, once.
The folders must be in the same Dropbox account you connect here.

## 1. Make the app

1. https://www.dropbox.com/developers/apps › **Create app**.
2. **Scoped access**, **Full Dropbox**, any name.
3. On the **Permissions** tab tick `files.metadata.read`, `files.content.read` and `sharing.read`, then **Submit**.
4. On the **Settings** tab, copy the **App key** and **App secret**.

## 2. Get a long-lasting key (refresh token)

Open this address in your browser, with your app key in place of `APP_KEY`:

    https://www.dropbox.com/oauth2/authorize?client_id=APP_KEY&token_access_type=offline&response_type=code

Allow it. Dropbox shows a code. Within a few minutes, run this in a terminal (all one line, your three values in):

    curl https://api.dropboxapi.com/oauth2/token -d code=THE_CODE -d grant_type=authorization_code -u APP_KEY:APP_SECRET

The answer contains `"refresh_token": "..."`. Copy that value. It doesn't expire.

## 3. Give the three secrets to your site

Cloudflare › Workers & Pages › your site › **Settings › Variables and Secrets** › Add, each as **Secret**:

- `DROPBOX_APP_KEY`
- `DROPBOX_APP_SECRET`
- `DROPBOX_REFRESH_TOKEN`

Deploy. Galleries and playlists made in the Studio now load. In page text you can also write
`{{< gallery url="https://www.dropbox.com/scl/fo/..." >}}` or `{{< audio-playlist url="..." >}}`.

The public worker verifies the folder share is publicly downloadable, issues short-lived signed media references, and verifies each referenced file still belongs to that share before issuing a temporary link. Unscoped paths and raw cursors are not accepted. Owner-only browsing is a separate service; do not share private Back end or client folders.
