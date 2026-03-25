---
name: koha-library
description: Search the GBS library catalog and check book availability. Use when the user asks about library books, whether the library has a specific title, or wants to check if a book is available.
---

# Koha Library Search

Search the GBS Flexon Library catalog powered by Koha.

## Tools

### search_books
Search by title, author, ISBN, subject, or keyword.

### check_availability
Check if a specific book (by biblio_id) is on the shelf or checked out.

## Usage Pattern

1. Use `search_books` to find matching books
2. Use `check_availability` on results to get shelf status and call numbers
3. Present results as a table: title, author, call number, status (Available/Checked Out/Lost/etc.)
4. If no results, suggest trying a broader keyword search or alternate spelling

## Examples

User: "Do we have Systematic Theology by Grudem?"
→ search_books(query="Systematic Theology", search_type="title")
→ check_availability(biblio_id=<result>)
→ Present: title, author, call number, available/checked out

User: "Search for books about holiness"
→ search_books(query="holiness", search_type="keyword")
→ Present list with biblio_id, title, author
