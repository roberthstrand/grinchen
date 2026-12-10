// Startpunktet: go run . "oppgaven din"
package main

import (
	"context"
	"fmt"
	"os"
	"strings"

	"nisseverksted/agent"
	"nisseverksted/fiks"
	"nisseverksted/karakter"
	"nisseverksted/tavle"
)

func main() {
	if agent.Miljo("ANTHROPIC_API_KEY") == "" {
		fmt.Fprintln(os.Stderr, "Mangler ANTHROPIC_API_KEY. Kopier .env.example til .env i roten av repoet og lim inn nøkkelen.")
		os.Exit(1)
	}
	if len(os.Args) == 2 && os.Args[1] == "kalibrer" {
		riktig, err := kalibrer(context.Background())
		if err != nil {
			fmt.Fprintln(os.Stderr, "\n✖", err)
			os.Exit(1)
		}
		if !riktig {
			os.Exit(1)
		}
		return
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
	tavla, err = tavle.Last(tavlefil, tavlemappe)
	if err != nil {
		fmt.Fprintf(os.Stderr, "✖ %v\nRett eller slett filen for å starte en ny historikk.\n", err)
		os.Exit(1)
	}
	fikser, err = fiks.Last(fiksfil)
	if err != nil {
		fmt.Fprintf(os.Stderr, "✖ %v\nRett eller slett filen for å starte med den opprinnelige assistenten.\n", err)
		os.Exit(1)
	}
	brukFikser()

	// Tavla er for frontenden. Kan den ikke skrives, kjører verkstedet likevel.
	if err := tavla.Start(oppgave, gruppen); err != nil {
		fmt.Fprintln(os.Stderr, "Resultattavla kan ikke skrives:", err)
	}
	if err := tavla.SettFikser(fikser.Alle()); err != nil {
		fmt.Fprintln(os.Stderr, "Resultattavla kan ikke skrives:", err)
	}
	fmt.Printf("\n🎲 Gruppen\n%s\n", karakterarkene())
	if n := len(fikser.Alle()); n > 0 {
		fmt.Printf("🔧 Assistenten har %d fikser fra tidligere kjøringer.\n", n)
	}
	fmt.Printf("\n🎄 %s\n\n", oppgave)

	_, err = agent.KjorAgent(context.Background(), verksmester, oppgave)
	if err := tavla.Avslutt(gruppen); err != nil {
		fmt.Fprintln(os.Stderr, "Resultattavla kan ikke skrives:", err)
	}
	if err != nil {
		fmt.Fprintln(os.Stderr, "\n✖", err)
		os.Exit(1)
	}
	fmt.Printf("\n🎲 Gruppen etter kjøringen\n%s\n", karakterarkene())
	if gruppen.Over() {
		fmt.Println("💀 Forsvareren falt, og kjøringen ble avsluttet.")
	}
}
