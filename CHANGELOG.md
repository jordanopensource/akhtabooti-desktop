# Changelog

All notable changes to this project are documented here.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- Apache-2.0 licence, security policy and threat model documentation.
- SHA256 checksums and build provenance attestation for release artifacts.
- Scanned PDFs are now read with OCR.
- Export dialog with PDF (printable, right-to-left aware), CSV (UTF-8 with BOM so
  Arabic opens correctly in Excel) and JSON. An opt-in "Include real values"
  checkbox shows a sensitivity warning.
- Scans show a live count of processed files and elapsed time. The results
  screen shows whether the scan completed or was cancelled, and its final
  duration. Exports include the status, start time, duration and file count.

### Changed

- Cancelling a scan now stops it and keeps the partial results, marked as
  incomplete, instead of discarding them.
- The JSON export is now an object, `{ "scan": {...}, "files": [...] }`, instead
  of a bare array of files. The CSV export starts with a few metadata rows
  followed by an empty line.
- "Paths scanned" is now "Files processed" and counts files, not paths.
- Exported reports now mask email addresses and phone numbers by default,
  including JSON, which previously contained the real values.
- The scanning engine now comes from crates.io (`akhtabooti-core` 0.1.3), and
  the OCR models ship with the app.
- OCR now uses the PP-OCRv6 medium detection model and recognizes both Arabic
  and English text, choosing the Arabic or English model per text region.

- Releases are now cut from `v*` tags rather than a branch.
- CI runs on the branches actually used for development.
- The report save dialog now opens from the Rust side, so the destination path
  is no longer supplied by the webview.

### Security

- Enabled a restrictive content security policy, which was previously disabled.
- Removed the `write_file` command, which accepted an arbitrary path from the
  frontend.

## [0.1.0] - 2026-09-17

Initial pre-release. Scans local files and folders for email addresses, phone
numbers and other personal identifiers, and exports findings as JSON.
