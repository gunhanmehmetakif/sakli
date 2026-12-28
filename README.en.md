<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="tasarim/sistem/logo/logo-koyu.svg">
  <img src="tasarim/sistem/logo/logo.svg" alt="Saklı" width="300">
</picture>

### An AI workspace for lawyers

You see the original document. The AI sees the redacted one.

[Türkçe (full documentation)](README.md)

<a href="medya/sakli-tanitim.mp4"><img src="medya/video-kapak.webp" alt="Saklı promo video, 50 seconds" width="820"></a>

</div>

**Saklı** ("hidden" in Turkish) is a Windows desktop app. It finds names, addresses, ID numbers, IBANs, phone numbers and similar data in Turkish legal documents **on your own computer** and replaces them with labels such as `[İSİM_1]`. Claude reads only the labelled text; answers are shown to you with the real names restored.

<img src="medya/tahta.webp" alt="The board of a case file with its chat" width="820">

## Highlights

- **Local redaction** of PDF, Word, Excel, CSV and TXT with rules and two offline Turkish NER models. You review and approve every document.
- **A separate workspace per case:** board, documents, chat and an AI that knows only that case.
- **Notes, links and contradictions** suggested from the documents, with the source location.
- **Deadlines and reminders**, drafts exported to Word, and document edits shown as − / + for approval.

## Privacy, honestly

- Redaction is **not complete**; the final check is yours. On made-up legal documents, 331 of 341 private items (97.1%, health data excluded) were fully redacted. This figure is slightly optimistic, because the last fixes were made after seeing the errors.
- Images you explicitly allow are sent to Claude **without redaction**.
- Health information and dates other than birth dates are not redacted.

## Run from source

Requires Windows, Python (tested with 3.14.2), Git Bash, and [Claude Code](https://code.claude.com/docs) installed and signed in for the chat. The interface is in Turkish.

```bash
git clone https://github.com/gunhanmehmetakif/sakli.git
cd sakli
pip install -r uygulama/requirements.txt
bash sansurleme/araclar/model_indir.sh sansurleme/modeller \
  "btniq/kvkk-ner-bert-turkish||btniq-kvkk" \
  "ytu-ce-cosmos/modernbert-tr-pii-ner||ytu-modernbert"   # about 1 GB, once
python uygulama/ana.py
```

All people and documents in this repository are fictional. Code is licensed under [GNU AGPL v3](LICENSE); the models and the music in the video have their own licences. Not affiliated with Anthropic.
