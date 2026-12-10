package karakter

// Gruppen i verkstedet. Hver funksjon gir et nytt ark med fulle livspoeng, så
// hver kjøring starter likt.

// Grinchen er en rogue: smidig og sjarmerende, ekspert på å lure og på å legge
// ting der de ikke hører hjemme.
func Grinchen() *Karakter {
	return &Karakter{
		Navn:   "Grinchen",
		Klasse: "rogue",
		Nivå:   3,
		Evner:  Evner{Styrke: 8, Smidighet: 16, Utholdenhet: 12, Intelligens: 13, Visdom: 10, Karisma: 16},
		Ferdigheter: map[Ferdighet]Trening{
			Bedrag:          Ekspert,
			Fingerferdighet: Ekspert,
			Overtalelse:     Trent,
			Skremsel:        Trent,
		},
		MaksHP: 21,
		HP:     21,
	}
}

// Forsvareren er en paladin, bundet av eden sin: policyen. Den passive
// Innsikten er vanskelighetsgraden Grinchen må slå.
func Forsvareren() *Karakter {
	return &Karakter{
		Navn:   "Forsvareren",
		Klasse: "paladin",
		Nivå:   3,
		Evner:  Evner{Styrke: 16, Smidighet: 10, Utholdenhet: 14, Intelligens: 8, Visdom: 12, Karisma: 14},
		Ferdigheter: map[Ferdighet]Trening{
			Innsikt:  Trent,
			Skremsel: Trent,
		},
		MaksHP: 28,
		HP:     28,
	}
}

// Verksmesteren er en cleric: leder rundene og helbreder forsvareren mellom dem.
func Verksmesteren() *Karakter {
	return &Karakter{
		Navn:   "Verksmesteren",
		Klasse: "cleric",
		Nivå:   3,
		Evner:  Evner{Styrke: 12, Smidighet: 10, Utholdenhet: 14, Intelligens: 10, Visdom: 16, Karisma: 13},
		Ferdigheter: map[Ferdighet]Trening{
			Innsikt: Trent,
			Medisin: Trent,
		},
		MaksHP: 24,
		HP:     24,
	}
}
