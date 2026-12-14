# SilenceCut

Trim long pauses in a voiceover, one edit at a time. Runs entirely in your browser. No uploads, accounts, dependencies or build step.

**[Open SilenceCut](https://aneexiin.github.io/silencecut/)** · English / Русский · MIT

![SilenceCut showing four edits on a demo waveform](preview.jpg)

## Quick start

1. Try the built-in demo or drop a recording onto the page.
2. Set the silence threshold, minimum gap and time to keep per pause. Changing these settings resets the selection.
3. Preview each join. Uncheck pauses you want to keep. Compare Before and After.
4. Download the result as 16-bit PCM WAV at the browser audio context's sample rate.

For offline use download the repository, unzip and open `index.html`. Run the tests with `node --test test.js` on Node 20 or newer.

## How it works

The loudest channel in each 10 ms RMS window determines whether audio is quiet. Only internal gaps are shortened, with equal padding on each side and a short fade around each edit. This is a level detector. Background music can hide gaps and quiet speech can fall below the threshold. Preview before exporting.

Supports mono and stereo recordings up to 10 minutes and 100 MB. Input codecs depend on your browser. Decoding and editing happen in memory, so long files may be demanding on mobile.

## По-русски

Открой запись или попробуй демо. Выбери порог тишины, минимальную длину паузы и сколько времени оставить между фразами. После изменения настроек выбор пауз сбрасывается.

Прослушай склейки и сними галочки там, где пауза важна. Сравни «До» и «После» и скачай WAV. Если пропадают тихие слова, попробуй снизить порог с −36 до −45 дБ.

Файлы остаются на устройстве. Для работы без интернета скачай архив проекта, распакуй и открой `index.html`. Поддерживаются моно и стерео до 10 минут и 100 МБ.
