// Startpunktet: go run . "oppgaven din"
package main

import (
	"context"
	"fmt"
	"os"
	"strings"

	"nisseverksted/agent"
	"nisseverksted/karakter"
)

func main() {
	if agent.Miljo("ANTHROPIC_API_KEY") == "" {
		fmt.Fprintln(os.Stderr, "Mangler ANTHROPIC_API_KEY. Kopier .env.example til .env i roten av repoet og lim inn nøkkelen.")
		os.Exit(1)
	}
	oppgave := strings.TrimSpace(strings.Join(os.Args[1:], " "))
	if oppgave == "" {
		oppgave = eksempelOppgave
	}

	var err error
	gruppen, err = karakter.LastGruppe(gruppefil)
	if err != nil {
		fmt.Fprintf(os.Stderr, "✖ %v\nRett eller slett filen for å starte på nivå 1.\n", err)
		os.Exit(1)
	}
	fmt.Printf("\n🎲 Gruppen\n%s\n", karakterarkene())
	fmt.Printf("\n🎄 %s\n\n", oppgave)

	if _, err := agent.KjorAgent(context.Background(), verksmester, oppgave); err != nil {
		fmt.Fprintln(os.Stderr, "\n✖", err)
		os.Exit(1)
	}
	fmt.Printf("\n🎲 Gruppen etter kjøringen\n%s\n", karakterarkene())
}
