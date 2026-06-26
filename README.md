# aa-clock

ASCII art clock implemented in **TypeScript**, **Go**, **Java**, and **Ruby**.

Displays the current time in large ASCII block digits in the terminal (or via a Web UI for the TypeScript version).

## Implementations

| Language   | File(s)                        | Description                                      |
|------------|--------------------------------|--------------------------------------------------|
| TypeScript | `src/server.ts`                | HTTP server with canvas-based Web UI — clock, countdown timer, rainbow mode, color/size controls |
| Go         | `asciiclock.go`                | Terminal ASCII clock — 5-row block digits, refreshing every second |
| Java       | `AsciiClock.java`              | Terminal ASCII clock — 5-row block digits, animated in-place |
| Ruby       | `asciiclock.rb`                | Terminal ASCII clock with random character mode — character changes every minute |
| Ruby       | `asciiclock_server.rb`         | (HTTP server variant)                             |

## Usage

### TypeScript (Web UI)

```bash
npm install
npm run dev
# Open http://localhost:3000
```

### Go

```bash
go run asciiclock.go
```

### Java

```bash
javac AsciiClock.java && java AsciiClock
```

### Ruby

```bash
ruby asciiclock.rb          # normal mode
ruby asciiclock.rb rand     # random character every minute
```
