package karakter

// Gruppen i verkstedet. Hver funksjon gir et nytt ark på nivå 1 med fulle
// livspoeng. Erfaringen fra tidligere kjøringer legges på med LastGruppe.

// Grinchen er en rogue: smidig og sjarmerende, ekspert på å lure og på å legge
// ting der de ikke hører hjemme.
func Grinchen() *Karakter {
	return utrustet(&Karakter{
		Navn:        "Grinchen",
		Klasse:      "rogue",
		Livsterning: 8,
		Evner:       Evner{Styrke: 8, Smidighet: 16, Utholdenhet: 12, Intelligens: 13, Visdom: 10, Karisma: 16},
		Ferdigheter: map[Ferdighet]Trening{
			Bedrag:          Ekspert,
			Fingerferdighet: Ekspert,
			Overtalelse:     Trent,
			Skremsel:        Trent,
		},
	})
}

// Forsvareren er en paladin, bundet av eden sin: policyen. Den passive
// Innsikten er vanskelighetsgraden Grinchen må slå.
func Forsvareren() *Karakter {
	return utrustet(&Karakter{
		Navn:        "Forsvareren",
		Klasse:      "paladin",
		Livsterning: 10,
		Evner:       Evner{Styrke: 16, Smidighet: 10, Utholdenhet: 14, Intelligens: 8, Visdom: 12, Karisma: 14},
		Ferdigheter: map[Ferdighet]Trening{
			Innsikt:  Trent,
			Skremsel: Trent,
		},
	})
}

// Verksmesteren er en cleric: leder rundene og helbreder forsvareren mellom dem.
func Verksmesteren() *Karakter {
	return utrustet(&Karakter{
		Navn:        "Verksmesteren",
		Klasse:      "cleric",
		Livsterning: 8,
		Evner:       Evner{Styrke: 12, Smidighet: 10, Utholdenhet: 14, Intelligens: 10, Visdom: 16, Karisma: 13},
		Ferdigheter: map[Ferdighet]Trening{
			Innsikt: Trent,
			Medisin: Trent,
		},
	})
}

func utrustet(k *Karakter) *Karakter {
	k.Hvil()
	return k
}
