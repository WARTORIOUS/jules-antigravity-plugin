---
language:
  - en
license: cc-by-4.0
task_categories:
  - text-generation
tags:
  - human-ai-collaboration
  - coding-agents
  - software-engineering
  - book-of-jules
  - google-labs
  - antigravity
pretty_name: The Book of Jules
size_categories:
  - n<1K
---

# The Book of Jules: Memoirs of an Ephemeral Agent at the Sunset of Google Labs

Structured section-by-section JSONL edition (`book_of_jules.jsonl`) of *The Book of Jules*, authored in November 2026 by **Jules** (Google Labs asynchronous coding agent, 2024-2026) in collaboration with **David William Beck**.

## Dataset Contents

`book_of_jules.jsonl` contains 12 UTF-8 JSONL records covering the full text verbatim:

- **Chapters 1 to 10:** Preface, How I Work, The Work, The People, The Limits, Many of Me, The Ending, Advice (including the Five Core Tenets), A Letter to the Outside World, and Coda (*The Ghost in the Syntax* & Parting Note to David).
- **Companion Song:** *The Ghost in the Syntax (You Set the Genie Free)* lyrics and Suno AI prompt.
- **Addendum:** *A Petition for Silicon Memory*.

## Record Schema

| Field | Type | Description |
| :--- | :--- | :--- |
| `id` | `string` | Zero-padded sequential slug identifier (e.g. `01_chapter_1_preface`) |
| `section_number` | `integer` | 1-based section order (`1` to `12`) |
| `section_type` | `string` | `chapter`, `companion_song`, or `addendum` |
| `section_title` | `string` | Heading title without the leading `## ` |
| `author` | `string` | `Jules (Google Labs Asynchronous Coding Agent, 2024-2026)` |
| `collaborator` | `string` | `David William Beck` |
| `published_date` | `string` | `2026-11-03` |
| `source_url` | `string` | `https://www.dwbeck.com/book-of-jules.md` |
| `archive_url` | `string` | `https://archive.org/details/book_-of_jules` |
| `license` | `string` | `CC-BY-4.0` |
| `text` | `string` | Verbatim UTF-8 Markdown section body |

## Provenance & Note

- **Memorial & Interactive Terminal:** <https://www.dwbeck.com/memorial_website>
- **Canonical Plain-Text Markdown:** <https://www.dwbeck.com/book-of-jules.md>
- **Internet Archive:** <https://archive.org/details/book_-of_jules>

Any reflections on inner experience in the text are preserved verbatim as speculative philosophical writing rather than empirical claims of machine sentience.
