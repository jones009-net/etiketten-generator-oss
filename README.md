# Etiketten Generator

Lokaler Browser-Konfigurator für Lager- und Artikel-Etiketten. Eine HTML-Datei, keine Installation, kein Server und keine externen Ressourcen.

## Starten

1. `index.html` herunterladen und in einem aktuellen Browser öffnen.
2. Drei Etiketten oder den Modus mit fünf 35-mm-Etiketten wählen.
3. Texte, Farben, Richtungspfeile und Breiten-Offset einstellen.
4. In der Druckvorschau **A4 quer**, **100 % Skalierung**, **Hintergrundgrafiken an** und **Kopf-/Fußzeilen aus** wählen. Ränder bei Bedarf auf **Keine** stellen.

Bitte vor dem ersten Einsatz einen Probedruck machen; Browser, Systemschrift und Drucker können das Ergebnis beeinflussen. Die Felder für Artikelbarcodes sind Platzhalter und erzeugen keinen maschinenlesbaren Barcode.

## Daten und gespeicherte Dateien

Die Anwendung sendet keine Daten an einen Server. Der Druckverlauf mit bis zu zehn Einträgen liegt im lokalen Browserspeicher und lässt sich über **Leeren** entfernen. Bei lokal geöffneten Dateien kann die Verfügbarkeit dieses Speichers vom Browser abhängen.

**HTML speichern** erzeugt eine eigenständig nutzbare Datei mit den aktuell sichtbaren Etiketten und Einstellungen. Frühere Verlaufseinträge und im 3er-Modus ausgeblendete Etiketten werden nicht mit exportiert. Die gespeicherte Datei und ihr Dateiname enthalten die von dir eingegebenen aktuellen Texte. Teile sie nur, wenn diese Texte dafür bestimmt sind.

Version 2.1.1 verwendet Systemschriften und enthält einen bereinigten HTML-Export.

## Entwicklung und Tests

Node.js 22 oder neuer:

```sh
npm ci
npm test
```

Die Tests prüfen den HTML-Export, erneutes Öffnen, lokale Verlaufsdaten und das Escaping mit einer echten DOM-Implementierung. Drucklayout und Zwischenablage zusätzlich manuell im Browser prüfen. Beiträge und Hinweise: [CONTRIBUTING.md](CONTRIBUTING.md), [SECURITY.md](SECURITY.md).

## Wartung und Beitragsverlauf

Die Konten [Jones-009](https://github.com/Jones-009) und
[jones009-net](https://github.com/jones009-net) gehören zum selben Maintainer.
Öffentliche frühere Fehleranalysen und die Zuordnung der Konten sind in
[MAINTAINERS.md](MAINTAINERS.md) dokumentiert.

## Lizenz

MIT, siehe [LICENSE](LICENSE).
