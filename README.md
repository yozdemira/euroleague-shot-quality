# EuroLeague Shot Quality

EuroLeague ve EuroCup maçlarındaki her şutu sahada gösteren ve şutun girme ihtimalini tahmin eden bir Grafana plugin'i.

Ali Ege Yözdemir, MIS 233.01 Advanced Web Development, Boğaziçi Üniversitesi. Bireysel proje.

![Fenerbahçe - Efes maçı, 29 Ocak 2026](docs/03-dashboard.png)

## Çalıştırma

Gerekenler: Node.js 24, Docker ve internet bağlantısı.

```bash
npm install
npm run build
docker compose up --build
```

Tarayıcıda http://localhost:3000/d/shot-quality adresini açın ve **Game** kutusundan bir maç seçin. Takım adı, skor ya da tarihle arama yapılabilir. Liste 2022-23 sezonundan bugüne kadar olan maçları içerir.

## Parçalar

| Parça                  | Ne yapar                                                                       |
| ---------------------- | ------------------------------------------------------------------------------ |
| EuroLeague data source | Maçları ve şutları EuroLeague'in açık API'sinden Grafana üzerinden çeker       |
| Shot Map paneli        | Şutları sahada gösterir; ısı haritası, takım, oyuncu ve periyot filtresi       |
| Shot Quality paneli    | Tarayıcıda küçük bir yapay sinir ağı eğitir ve seçilen maçın şutlarını puanlar |

Dashboard dosyası: `provisioning/dashboards/shot-quality.json`.

## Model

- Son 40 maçtan öğrenir, seçilen maçı puanlar. Seçilen maç eğitimde kullanılmaz.
- Kullandığı bilgiler: uzaklık, açı, şut türü, maç saati ve skor farkı.
- Bir şuta tıklayınca girme ihtimali görünür. Boş bir noktaya tıklayınca oradan atılacak bir şutun ihtimali görünür.
- Panel, maçların dörtte birini ayırıp modeli onlarla sınar ve sonucu basit bölge yüzdeleriyle karşılaştırır.

582 maç ve 70.899 şutla yapılan testte sonuçlar (log loss, düşük olan daha iyi):

| Yöntem             | Log loss |
| ------------------ | -------- |
| Genel yüzde        | 0.692    |
| Bölge yüzdesi      | 0.646    |
| Lojistik regresyon | 0.639    |
| Yapay sinir ağı    | 0.637    |

Veride savunmacının uzaklığı yok. Bu yüzden aynı noktadan atılan boş ve baskılı şut aynı ihtimali alır.

## Veri kontrolü

- Sadece puanları resmi skorla tutan maçlar gösterilir.
- Konumu eksik, üç sayı çizgisiyle çelişen, tekrarlanan ya da maç saatiyle uyuşmayan şutlar çıkarılır. 75.451 şutun 4.552'si (%6) bu yüzden çıkarıldı.
- 2009-2014 sezonları kullanılmadı, çünkü o maçlarda kaçan şutların çoğu kayıtlı değil.

## Bonuslar

| Bonus            | Nerede                                                                                  |
| ---------------- | --------------------------------------------------------------------------------------- |
| Datasource add   | `src/datasource`                                                                        |
| Datasource ops   | Maç, takım, oyuncu ve format seçenekleri; dashboard değişkeni; önbellek; hata mesajları |
| Panel ops        | `src/panels/shot-map`: ısı haritası, filtreler, hover, tıklama, klavye, seçenekler      |
| Additional panel | `src/panels/shot-quality`                                                               |
| AI               | `src/core/model.ts`, `src/panels/shot-quality/learn.ts`                                 |
| Good code        | TypeScript, ESLint, Prettier                                                            |
| Test             | 46 birim testi                                                                          |
| Documentation    | Bu dosya                                                                                |
| GitHub           | https://github.com/yozdemira/euroleague-shot-quality                                    |

## Kontrol

```bash
npm run typecheck
npm run lint
npm run test:ci
```
