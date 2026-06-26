DIGITS_TPL = [
  ["AAA", "A A", "A A", "A A", "AAA"],
  ["  A", "  A", "  A", "  A", "  A"],
  ["AAA", "  A", "AAA", "A  ", "AAA"],
  ["AAA", "  A", "AAA", "  A", "AAA"],
  ["A A", "A A", "AAA", "  A", "  A"],
  ["AAA", "A  ", "AAA", "  A", "AAA"],
  ["AAA", "A  ", "AAA", "A A", "AAA"],
  ["AAA", "  A", "  A", "  A", "  A"],
  ["AAA", "A A", "AAA", "A A", "AAA"],
  ["AAA", "A A", "AAA", "  A", "AAA"],
]
COLON_TPL = [" ", ":", " ", ":", " "]

CHARS = %w[# @ % & O X M W 0 B 8 $ * + = ▓ ▒ ░ █ ▄ ◆ ◈ ◎ ● ■ □ ★ ☆ ♦]

@char  = ARGV[1] || "#"
@mode  = ARGV[0] == "rand" ? :random : :normal
@last_min = Time.now.to_i / 60

if @mode == :random
  @char = CHARS.sample
end

def build(c)
  d = DIGITS_TPL.map { |row| row.map { |s| s.gsub("A", c) } }
  co = COLON_TPL.map { |s| s.tr(":", c) }
  [d, co]
end

print "\e[?25l"
at_exit { print "\e[?25h"; puts }

loop do
  now_min = Time.now.to_i / 60
  if @mode == :random && now_min != @last_min
    @char = CHARS.sample
    @last_min = now_min
  end

  c = @char
  d, co = build(c)

  t = Time.now.strftime("%H%M%S")
  idx = [t[0].to_i, t[1].to_i, -1, t[2].to_i, t[3].to_i, -1, t[4].to_i, t[5].to_i]

  5.times do |r|
    s = ""
    idx.each_with_index do |v, i|
      s << (v == -1 ? co[r] : d[v][r])
      s << "  " if i < idx.length - 1
    end
    puts s
  end

  print "\e[5A"
  sleep 0.5
end
