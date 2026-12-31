<h1 align="center">BloodSuno</h1>

<p align="center">
  A Model Context Protocol server, written in Blood, that downloads a Suno track and its cover art from a song link.
</p>

<p align="center">
  <a href="https://github.com/BloodApps/BloodSuno/actions/workflows/ci.yml"><img src="https://github.com/BloodApps/BloodSuno/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI status"></a>
</p>

<p align="center">
  <a href="docs/PLAN.md">Plan</a> ·
  <a href="CONTRIBUTING.md">Contributing</a> ·
  <a href="https://github.com/BloodApps/BloodSuno/discussions">Discussions</a>
</p>

## What it does

Give it a link like `https://suno.com/song/<id>` and it downloads:

- the audio as `.m4a`
- the cover art as `<name>.jpeg`

Both files land in one folder, named `<handle> - <title>` with characters that are safe on disk. If a file with that name already exists, the new one gets a number behind it.

It needs no Suno account and no API key: it reads the song page and takes the media URLs from it.

## Features

| Feature | State |
|---|---|
| Song download, audio and cover | v1 |
| MCP tool `download_suno_track`, argument `url`, optional `dir` | v1 |
| Default folder `~/Music/Suno`, overridable per call | v1 |
| Playlist download | planned, see [the plan](docs/PLAN.md) |

## Set up

You need the [Blood toolchain](https://github.com/BloodApps/BloodSuno) 0.0.25 or newer.

```sh
git clone https://github.com/BloodApps/BloodSuno.git
cd BloodSuno
blood pkg fetch
blood build -o bloodsuno
```

## Use

Add the server to your MCP client:

```json
{
  "mcpServers": {
    "bloodsuno": {
      "command": "/path/to/bloodsuno"
    }
  }
}
```

Then ask the assistant to download a song, or call the tool directly:

```
download_suno_track(url = "https://suno.com/song/<id>")
download_suno_track(url = "https://suno.com/song/<id>", dir = "~/Music/My Songs")
```

## Limits

- Songs only. A playlist link is not accepted yet.
- One track per call.
- Audio is saved as it comes from Suno (`m4a`), with no ID3 tags stamped on it.
- The audio host comes from the song page. If Suno changes its page, the server reports the failure instead of guessing.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Issues first, then a branch `issue-<number>-<short-name>` and a pull request.

## License

[MIT](LICENSE).