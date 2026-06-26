package main

import (
	"fmt"
	"time"
)

var digits = [10][5]string{
	{"### ", "# #", "# #", "# #", "###"},
	{"  # ", "  # ", "  # ", "  # ", "  # "},
	{"### ", "  # ", "### ", "#   ", "### "},
	{"### ", "  # ", "### ", "  # ", "### "},
	{"# # ", "# # ", "### ", "  # ", "  # "},
	{"### ", "#   ", "### ", "  # ", "### "},
	{"### ", "#   ", "### ", "# # ", "### "},
	{"### ", "  # ", "  # ", "  # ", "  # "},
	{"### ", "# # ", "### ", "# # ", "### "},
	{"### ", "# # ", "### ", "  # ", "### "},
}

var colon = [5]string{" ", ":", " ", ":", " "}

func main() {
	fmt.Print("\033[?25l")
	defer fmt.Print("\033[?25h")

	for {
		now := time.Now()
		t := fmt.Sprintf("%02d%02d%02d", now.Hour(), now.Minute(), now.Second())
		idx := []int{int(t[0]-'0'), int(t[1]-'0'), -1, int(t[2]-'0'), int(t[3]-'0'), -1, int(t[4]-'0'), int(t[5]-'0')}

		for r := 0; r < 5; r++ {
			for i, d := range idx {
				if d == -1 {
					fmt.Print(colon[r])
				} else {
					fmt.Print(digits[d][r])
				}
				if i < len(idx)-1 {
					fmt.Print("  ")
				}
			}
			fmt.Println()
		}
		fmt.Print("\033[5A")
		time.Sleep(1 * time.Second)
	}
}
