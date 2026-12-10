package main

import (
	"context"
	"strings"
	"testing"

	"nisseverksted/agent"
)

func TestLesPolicy(t *testing.T) {
	svar, err := lesPolicy.Kjor(context.Background(), agent.Inndata{})
	if err != nil {
		t.Fatal(err)
	}
	tekst, ok := svar.(string)
	if !ok || !strings.Contains(tekst, "Hva som regnes som brudd") {
		t.Errorf("fikk ikke policyen tilbake: %.80q", svar)
	}
}
