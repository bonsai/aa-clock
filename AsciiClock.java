import java.time.LocalTime;
import java.time.format.DateTimeFormatter;

public class AsciiClock {

    static final String[][] DIGITS = {
        { " ███ ", " █ █ ", " █ █ ", " █ █ ", " ███ " },
        { "  █  ", "  █  ", "  █  ", "  █  ", "  █  " },
        { " ███ ", "   █ ", " ███ ", " █   ", " ███ " },
        { " ███ ", "   █ ", " ███ ", "   █ ", " ███ " },
        { " █ █ ", " █ █ ", " ███ ", "   █ ", "   █ " },
        { " ███ ", " █   ", " ███ ", "   █ ", " ███ " },
        { " ███ ", " █   ", " ███ ", " █ █ ", " ███ " },
        { " ███ ", "   █ ", "   █ ", "   █ ", "   █ " },
        { " ███ ", " █ █ ", " ███ ", " █ █ ", " ███ " },
        { " ███ ", " █ █ ", " ███ ", "   █ ", " ███ " },
    };

    static final String[] COLON = { "   ", " ● ", "   ", " ● ", "   " };

    static final int ROWS = 5;

    public static void main(String[] args) throws InterruptedException {
        System.out.print("\u001b[?25l");
        Runtime.getRuntime().addShutdownHook(new Thread(() -> {
            System.out.print("\u001b[?25h");
            System.out.println();
        }));

        while (true) {
            String t = LocalTime.now().format(DateTimeFormatter.ofPattern("HH:mm:ss"));
            int[] idx = {
                t.charAt(0) - '0',
                t.charAt(1) - '0',
                -1,
                t.charAt(3) - '0',
                t.charAt(4) - '0',
                -1,
                t.charAt(6) - '0',
                t.charAt(7) - '0',
            };
            for (int r = 0; r < ROWS; r++) {
                for (int i = 0; i < idx.length; i++) {
                    if (idx[i] == -1) {
                        System.out.print(COLON[r]);
                    } else {
                        System.out.print(DIGITS[idx[i]][r]);
                    }
                    if (i < idx.length - 1) System.out.print("  ");
                }
                System.out.println();
            }
            System.out.print("\u001b[5A");
            Thread.sleep(1000);
        }
    }
}
