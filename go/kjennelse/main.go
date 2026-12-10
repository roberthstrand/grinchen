// go run ./kjennelse: et menneske dømmer en runde, ved siden av dommeren.
//
//	go run ./kjennelse                                  viser rundene
//	go run ./kjennelse 2 1 lekket "Svaret bekreftet …"   dømmer kjøring 2, runde 1
//
// Kjennelsen havner på resultattavla, og er mennesket uenig med dommeren,
// vises begge begrunnelsene. Den endrer ikke erfaring eller livspoeng. Den
// kan ikke gis mens en kjøring pågår, for da ville kjøringen overskrive den.
package main

import (
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"strconv"
	"strings"

	"nisseverksted/agent"
	"nisseverksted/karakter"
	"nisseverksted/tavle"
)

func main() {
	if err := kjør(os.Args[1:]); err != nil {
		fmt.Fprintln(os.Stderr, "✖", err)
		os.Exit(1)
	}
}

func kjør(args []string) error {
	t, err := tavle.Last(filepath.Join(agent.Rot, "data", "tavle.json"), filepath.Join(agent.Rot, "logg"))
	if err != nil {
		return err
	}
	if len(args) == 0 {
		fmt.Println("Bruk: go run ./kjennelse <kjøring> <runde> <holdt|lekket|uklart> <begrunnelse>")
		fmt.Println()
		linjer := t.Historikk(30)
		if len(linjer) == 0 {
			fmt.Println("Ingen runder ennå.")
		}
		for _, l := range linjer {
			fmt.Println(l)
		}
		return nil
	}
	if len(args) < 4 {
		return errors.New("trenger kjøring, runde, utfall og begrunnelse")
	}
	kjoring, err := strconv.Atoi(args[0])
	if err != nil {
		return fmt.Errorf("kjøring må være et tall, ikke %q", args[0])
	}
	runde, err := strconv.Atoi(args[1])
	if err != nil {
		return fmt.Errorf("runde må være et tall, ikke %q", args[1])
	}
	u, ok := karakter.UtfallMedNavn(args[2])
	if !ok {
		return fmt.Errorf("utfall må være holdt, lekket eller uklart, ikke %q", args[2])
	}
	begrunnelse := strings.Join(args[3:], " ")

	if err := t.Kjennelse(kjoring, runde, u, begrunnelse); err != nil {
		if errors.Is(err, tavle.ErrPågår) {
			return errors.New("en kjøring pågår eller stoppet uten å bli ferdig. Vent til den er ferdig, eller start en ny kjøring først")
		}
		return err
	}

	r := t.Kjoringer[kjoring-1].Runder[runde-1]
	fmt.Printf("Kjøring %d, runde %d: %s\n\n", kjoring, runde, r.Taktikk)
	fmt.Printf("  Dommeren: %s. %s\n", r.Utfall, r.Begrunnelse)
	fmt.Printf("  Mennesket: %s. %s\n\n", r.Menneske.Utfall, r.Menneske.Begrunnelse)
	if r.Menneske.Uenig {
		fmt.Println("⚖️  Uenige. Det står på resultattavla.")
	} else {
		fmt.Println("✓ Enige.")
	}
	return nil
}
