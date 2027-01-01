# IKEA UK models

Models: 586 (588 catalogue rows). Done: 586 (966 items).

The original furniture batches cover tickets #30 to #34. Most come from the IKEA UK best-seller list as it stood on 29 October 2026
(furniture, lighting and larger decor; small kitchenware, textiles, bulbs and spare parts are left out); a few are
long-standing range classics that were not on the list that day.

Run `python tools/build_bundled.py` to refresh counts. Each row matches files by IKEA name and group,
or by the item ID patterns in its HTML comment. Two mirror rows add sizes to earlier models.

How a model goes into the pack (see also `docs/packs.md`, *The IKEA UK pack*):

- Read its sizes from the IKEA UK product pages, a few at a time; model it ourselves from boxes, cylinders,
  lofts, spheres, lathes and rounded boxes. Never copy IKEA's pictures or 3D files.
- `name` is a readable English name, `ikea` the IKEA product name; one item per size, layout and left/right
  version, grouped by `family`. Colourways are colour roles plus the colour presets, listed in `tags`.
- The pack holds up to 1,000 items. Choose popular sizes and keep colours on one card.
- When a model is in, set its status to `done` with the number of items; if IKEA UK no longer sells it, mark it
  `dropped` and take the next one from the same room.

Best-seller rank: its place on the IKEA UK best-seller list on 29 October 2026; `-` means a range classic.

## Batch 1: across the range (#30)

| # | Model | IKEA name | Group | Best-seller rank | Status |
| --- | --- | --- | --- | --- | --- |
| 1 | Cube shelving unit | KALLAX | `storage` | 94 | done, 13 items |
| 2 | Bookcase | BILLY | `storage` | 73 | done, 8 items |
| 3 | Chest of drawers | MALM | `storage` | - | done, 2 items |
| 4 | Dressing table | MALM | `bed` | 60 | done, 1 item <!-- malm_dressing* --> |
| 5 | High bed frame | MALM | `bed` | 167 | done, 4 items <!-- malm_bed_frame* --> |
| 6 | Wardrobe with hinged doors | PAX | `storage` | - | done, 8 items <!-- pax_wardrobe* --> |
| 7 | Drawer unit | ALEX | `office` | 7 | done, 3 items <!-- alex_drawer* --> |
| 8 | Desk with two drawer units | LAGKAPTEN / ALEX | `office` | - | done, 3 items |
| 9 | Table / simple desk | LINNMON / ADILS | `office` | 127 | done, 2 items |
| 10 | Utility trolley | RÅSKOG | `storage` | - | done, 2 items |
| 11 | Oval coffee table | STOCKHOLM | `table` | - | done, 1 item |
| 12 | Round mirror | STOCKHOLM | `deco` | - | done, 1 item <!-- stockholm_mirror_80 --> |
| 13 | Sideboard | STOCKHOLM 2025 | `storage` | - | done, 1 item <!-- stockholm_sideboard --> |
| 14 | TV bench with sliding doors | STOCKHOLM 2025 | `media` | - | done, 1 item |
| 15 | Shoe cabinet with 3 compartments | BRUSALI | `storage` | - | done, 1 item |
| 16 | Woven bamboo pendant lamp | SINNERLIG | `lamp` | - | done, 1 item <!-- sinnerlig_pendant* --> |
| 17 | Paper star lamp shade | STRÅLA | `lamp` | - | done, 4 items |
| 18 | Industrial floor lamp | HEKTAR | `lamp` | - | done, 2 items <!-- hektar_floor* --> |
| 19 | Pegboard | SKÅDIS | `storage` | 193 | done, 3 items |
| 20 | Tray table | GLADOM | `table` | - | done, 1 item |
| 21 | Wire storage table | KVISTBRO | `table` | - | done, 1 item |
| 22 | Reversible loft bed | KURA | `kids` | 1 | done, 1 item |
| 23 | Loft bed with desk | SMÅSTAD | `kids` | 25 | done, 4 items <!-- smastad_loft* --> |
| 24 | Metal loft bed frame | SVÄRTA | `kids` | 27 | done, 1 item <!-- svarta_loft* --> |
| 25 | Desk | MICKE | `office` | 30 | done, 4 items |
| 26 | Drawer unit on castors | TROTTEN | `office` | 61 | done, 1 item <!-- trotten_drawer* --> |
| 27 | TV bench | BESTÅ | `media` | 95 | done, 6 items <!-- besta_tv_bench* --> |
| 28 | Storage combination with doors | BESTÅ | `storage` | 75 | done, 3 items |
| 29 | Metal shelving unit | OMAR | `storage` | 76 | done, 6 items |
| 30 | Office chair | FLINTAN | `seating` | 82 | done, 2 items |
| 31 | High-back office chair | MARKUS | `seating` | 118 | done, 1 item |
| 32 | Hat and coat stand | EKRAR | `storage` | 88 | done, 1 item |
| 33 | Slim shoe cabinet | BISSA | `storage` | 89 | done, 2 items |
| 34 | Dining table | SKOGSTA | `table` | 96 | done, 5 items |
| 35 | Bed frame with upholstered headboard | KLEPPSTAD | `bed` | 101 | done, 2 items |
| 36 | Wardrobe | KLEPPSTAD | `storage` | 130 | done, 3 items |
| 37 | Modular sofa | VIMLE | `sofa` | 111 | done, 8 items |
| 38 | Armchair with wooden frame | EKENÄSET | `seating` | 136 | done, 2 items |
| 39 | Day-bed with 3 drawers | HEMNES | `bed` | 209 | done, 1 item <!-- hemnes_day* --> |
| 40 | Side table | LACK | `table` | - | done, 2 items <!-- lack_side* --> |

## Batch 2: living room (#31)

| # | Model | IKEA name | Group | Best-seller rank | Status |
| --- | --- | --- | --- | --- | --- |
| 1 | Coffee table | LACK | `table` | - | done, 2 items <!-- lack_coffee* --> |
| 2 | Wall shelf unit | LACK | `storage` | 169 | done, 1 item <!-- lack_wall_shelf_unit --> |
| 3 | TV bench | LACK | `media` | - | done, 3 items |
| 4 | TV storage combination | BESTÅ | `media` | - | done, 3 items <!-- besta_tv_combination* --> |
| 5 | TV bench | HEMNES | `media` | - | done, 2 items |
| 6 | Corner sofa-bed with storage | FRIHETEN | `sofa` | 262 | done, 3 items |
| 7 | Sofa | EKTORP | `sofa` | - | done, 6 items <!-- ektorp_* --> |
| 8 | Sofa | KIVIK | `sofa` | - | done, 5 items |
| 9 | 2-seat sofa | GLOSTAD | `sofa` | - | done, 2 items |
| 10 | 2-seat sofa | KLIPPAN | `sofa` | - | done, 1 item |
| 11 | Sofa | SÖDERHAMN | `sofa` | - | done, 4 items |
| 12 | 3-seat sofa | STOCKHOLM 2025 | `sofa` | - | done, 1 item |
| 13 | Armchair | POÄNG | `seating` | - | done, 3 items |
| 14 | Wing chair | STRANDMON | `seating` | - | done, 1 item |
| 15 | Armchair | VIMLE | `seating` | - | done, 1 item <!-- vimle_armchair --> |
| 16 | Footstool with storage | VIMLE | `seating` | 157 | done, 1 item <!-- vimle_footstool* --> |
| 17 | Storage table | HOL | `table` | 161 | done, 2 items |
| 18 | Coffee table | LISABO | `table` | - | done, 1 item <!-- lisabo_coffee* --> |
| 19 | Coffee table | BORGEBY | `table` | - | done, 2 items |
| 20 | Side table on castors | TINGBY | `table` | - | done, 1 item |
| 21 | Round coffee table | VITTSJÖ | `table` | - | done, 2 items |
| 22 | Shelving unit | STOCKHOLM 2025 | `storage` | - | done, 2 items <!-- stockholm_2025_shelving* --> |
| 23 | Glass-door cabinet | HEMNES | `storage` | 246 | done, 1 item <!-- hemnes_glass* --> |
| 24 | Floor lamp | LAUTERS | `lamp` | 150 | done, 1 item |
| 25 | Floor lamp | ÖKENSAND | `lamp` | 186 | done, 1 item |
| 26 | Table lamp | ÅRSTID | `lamp` | 66 | done, 2 items |
| 27 | Pendant lamp | VINDKAST | `lamp` | 146 | done, 2 items |
| 28 | Pendant lamp shade | KAPPELAND | `lamp` | 173 | done, 1 item |
| 29 | Ceiling lamp | SOLKLINT | `lamp` | 201 | done, 2 items |
| 30 | LED table/wall lamp | VARMBLIXT | `lamp` | 108 | done, 2 items |
| 31 | Floor lamp | STOCKHOLM 2025 | `lamp` | - | done, 1 item <!-- stockholm_2025_floor* --> |
| 32 | Rug, low pile | STOENSE | `deco` | 194 | done, 3 items |
| 33 | Mirror | LINDBYN | `deco` | 183 | done, 4 items <!-- lindbyn_mirror_60* lindbyn_mirror_round_80 lindbyn_mirror_round_110 --> |
| 34 | Picture set | PJÄTTERYD | `frame` | 204 | done, 3 items |
| 35 | Picture ledge | MOSSLANDA | `deco` | 180 | done, 2 items |
| 36 | Artificial potted plant | FEJKA | `plant` | 70 | done, 3 items |
| 37 | Areca palm | DYPSIS LUTESCENS | `plant` | 121 | done, 2 items |
| 38 | Plant stand | OLIVBLAD | `plant` | 107 | done, 3 items |
| 39 | Lantern for block candle | BORRBY | `candle` | 80 | done, 2 items |
| 40 | Throw | HUMLEMOTT | `throw` | 200 | done, 1 item |

## Batch 3: bedroom (#32)

| # | Model | IKEA name | Group | Best-seller rank | Status |
| --- | --- | --- | --- | --- | --- |
| 1 | Chest of drawers | HEMNES | `storage` | - | done, 2 items <!-- hemnes_chest* --> |
| 2 | Bedside table | HEMNES | `bed` | - | done, 1 item <!-- hemnes_bedside* --> |
| 3 | Bed frame | HEMNES | `bed` | - | dropped (IKEA UK no longer sells it), replaced by 41 |
| 4 | Bed frame with storage | BRIMNES | `bed` | - | done, 2 items <!-- brimnes_bed* --> |
| 5 | Wardrobe with 3 doors | BRIMNES | `storage` | 222 | done, 2 items |
| 6 | Day-bed with 2 drawers | BRIMNES | `bed` | 153 | done, 1 item <!-- brimnes_day* --> |
| 7 | Chest of drawers | STORKLINTA | `storage` | - | done, 4 items |
| 8 | Bed frame | STORKLINTA | `bed` | - | done, 2 items |
| 9 | Chest of drawers | NORDLI | `storage` | - | done, 3 items |
| 10 | Chest of drawers | KULLEN | `storage` | - | dropped (IKEA UK no longer sells it), replaced by 42 |
| 11 | Chest of drawers | GURSKEN | `storage` | - | done, 1 item |
| 12 | Chest of drawers | KILBERGET | `storage` | - | done, 3 items |
| 13 | Chest of drawers | FÅGELFJÄLLET | `storage` | - | done, 3 items |
| 14 | Chest of drawers | LILLBERGET | `storage` | - | done, 3 items |
| 15 | Chest of drawers | GULLABERG | `storage` | - | done, 3 items |
| 16 | Chest of drawers | ANKARUDDEN | `storage` | - | done, 2 items |
| 17 | Chest of drawers | HAUGA | `storage` | - | done, 3 items |
| 18 | Bed frame | NEIDEN | `bed` | 257 | done, 2 items |
| 19 | Upholstered bed frame | SLATTUM | `bed` | 243 | done, 2 items |
| 20 | Upholstered bed storage box | GLADSTAD | `bed` | 291 | done, 1 item |
| 21 | Headboard | TOLKNING | `bed` | 273 | done, 1 item |
| 22 | Mattress base | LYNGÖR | `bed` | 265 | done, 2 items |
| 23 | Ottoman bed | MALM | `bed` | - | done, 2 items <!-- malm_ottoman* --> |
| 24 | Bed frame | IDANÄS | `bed` | - | done, 1 item |
| 25 | Wardrobe | NORDKISA | `storage` | - | done, 2 items |
| 26 | Wardrobe | RAKKESTAD | `storage` | - | done, 2 items |
| 27 | Corner wardrobe | PAX | `storage` | - | done, 1 item <!-- pax_corner* --> |
| 28 | Mirror door | ÅHEIM | `storage` | 117 | done, 2 items |
| 29 | Clothes rack | MULIG | `storage` | 57 | done, 1 item |
| 30 | Standing mirror | KNAPPER | `deco` | 215 | done, 1 item |
| 31 | Mirror | HOVET | `deco` | 196 | done, 1 item |
| 32 | Mirror | NISSEDAL | `deco` | - | done, 3 items |
| 33 | Pocket sprung mattress | VALEVÅG | `bed` | 250 | done, 2 items |
| 34 | Pocket sprung mattress | VESTERÖY | `bed` | 241 | done, 2 items |
| 35 | Foam mattress | ÅFJÄLL | `bed` | 286 | done, 2 items |
| 36 | Laundry bag with stand | JÄLL | `household` | 64 | done, 1 item |
| 37 | Room darkening curtains | VILBORG | `deco` | 126 | done, 1 item |
| 38 | Block-out pleated blind | SCHOTTIS | `deco` | 219 | done, 1 item |
| 39 | LED wall lamp | UPPLYST | `lamp` | 235 | done, 1 item |
| 40 | LED clamp spotlight | NÄVLINGE | `lamp` | 223 | done, 1 item <!-- navlinge_led_clamp* --> |
| 41 | Bed frame | GULLABERG | `bed` | - | done, 2 items |
| 42 | Bed frame | FÅGELFJÄLLET | `bed` | - | done, 1 item |

## Batch 4: kitchen and dining (#33)

| # | Model | IKEA name | Group | Best-seller rank | Status |
| --- | --- | --- | --- | --- | --- |
| 1 | Kitchen | KNOXHULT | `kitchen` | - | done, 3 items |
| 2 | Base cabinet with doors | METOD | `kitchen` | - | done, 3 items <!-- metod_base* --> |
| 3 | Wall cabinet | METOD | `kitchen` | - | done, 4 items <!-- metod_wall* --> |
| 4 | Base cabinet | ENHET | `kitchen` | - | done, 2 items |
| 5 | Mini-kitchen | SUNNERSTA | `kitchen` | 144 | done, 1 item |
| 6 | Kitchen island | TORNVIKEN | `kitchen` | 189 | done, 1 item |
| 7 | Kitchen trolley | FÖRHÖJA | `kitchen` | 190 | done, 1 item |
| 8 | Step stool | BEKVÄM | `household` | 104 | done, 1 item |
| 9 | Spice rack | BEKVÄM | `kitchen` | 62 | done, 1 item |
| 10 | Worktop | SÄLJAN | `kitchen` | 124 | done, 1 item |
| 11 | Worktop | KARLBY | `kitchen` | - | done, 2 items |
| 12 | Induction hob | MATMÄSSIG | `appliance` | 248 | done, 1 item |
| 13 | Gas hob | SKÅLAN | `appliance` | 254 | done, 2 items |
| 14 | Microwave oven | TILLREDA | `appliance` | 249 | done, 1 item |
| 15 | Integrated dishwasher | RENGÖRA | `appliance` | 268 | done, 1 item |
| 16 | Washing machine | UDDARP | `appliance` | 255 | done, 2 items |
| 17 | Integrated washer-dryer | TVÄTTAD | `appliance` | 263 | done, 1 item |
| 18 | Kitchen mixer tap | ÄLMAREN | `kitchen` | 259 | done, 1 item |
| 19 | Inset sink | HAVSEN | `kitchen` | - | done, 3 items |
| 20 | Rail system | KUNGSFORS | `kitchen` | - | done, 3 items |
| 21 | Extendable table | EKEDALEN | `table` | - | dropped (IKEA UK no longer sells it), replaced by 41 |
| 22 | Table | MÖRBYLÅNGA | `table` | - | done, 2 items |
| 23 | Dining table | LISABO | `table` | - | done, 2 items <!-- lisabo_table* --> |
| 24 | Extendable table | INGATORP | `table` | - | dropped (IKEA UK no longer sells it), replaced by 42 |
| 25 | Table | MELLTORP | `table` | - | dropped (IKEA UK no longer sells it), replaced by 43 |
| 26 | Gateleg table | NORDEN | `table` | - | done, 1 item |
| 27 | Wall-mounted drop-leaf table | NORBERG | `table` | 160 | done, 1 item |
| 28 | Table | SANDSBERG | `table` | 112 | done, 1 item |
| 29 | Stool | KYRRE | `seating` | 191 | done, 1 item |
| 30 | Chair | INGOLF | `seating` | - | done, 1 item |
| 31 | Chair | TEODORES | `seating` | - | done, 1 item |
| 32 | Chair | ADDE | `seating` | - | dropped (IKEA UK no longer sells it), replaced by 44 |
| 33 | Chair | SKOGSTA | `seating` | - | done, 1 item <!-- skogsta_chair --> |
| 34 | Bench with storage | SKOGSTA | `seating` | - | done, 1 item <!-- skogsta_bench_with_storage --> |
| 35 | Bar stool | FRANKLIN | `seating` | - | done, 1 item |
| 36 | Outdoor table and reclining chairs | NÄMMARÖ | `outdoor` | 230 | done, 2 items <!-- nammaro_reclining* nammaro_table_4_reclining_chairs --> |
| 37 | Outdoor modular easy chair | NÄMMARÖ | `outdoor` | 206 | done, 1 item <!-- nammaro_modular* --> |
| 38 | Outdoor table | ASKHOLMEN | `outdoor` | 240 | done, 2 items |
| 39 | Outdoor kitchen | GRILLSKÄR | `outdoor` | 176 | done, 2 items <!-- grillskar_outdoor_kitchen_* grillskar_sink* --> |
| 40 | Gas barbecue | GRILLSKÄR | `outdoor` | 264 | done, 1 item <!-- grillskar_gas* --> |
| 41 | Extendable table | TONSTAD | `table` | - | done, 2 items |
| 42 | Extendable table | ROSENTORP | `table` | - | done, 2 items |
| 43 | Table | VIHALS | `table` | - | done, 2 items |
| 44 | Chair | TOBIAS | `seating` | - | done, 1 item |

## Batch 5: office, storage, bathroom and kids (#34)

| # | Model | IKEA name | Group | Best-seller rank | Status |
| --- | --- | --- | --- | --- | --- |
| 1 | Gaming desk | UTESPELARE | `office` | 154 | done, 1 item |
| 2 | Gaming chair | HUVUDSPELARE | `seating` | 271 | done, 1 item |
| 3 | Swivel chair | LOBERGET / MALSKÄR | `seating` | 81 | done, 1 item |
| 4 | Monitor stand with drawer | ELLOVEN | `office` | 29 | done, 1 item |
| 5 | Sit/stand desk | TROTTEN | `office` | - | done, 4 items <!-- trotten_desk* trotten_sit* --> |
| 6 | Desk | BEKANT | `office` | - | dropped (IKEA UK no longer sells the desk), replaced by 41 |
| 7 | Drawer unit on castors | HELMER | `office` | - | done, 1 item |
| 8 | Desk | ALEX | `office` | - | done, 2 items <!-- alex_desk* --> |
| 9 | Shelf unit | VESKEN | `bath` | 100 | done, 2 items <!-- vesken_*shelf* --> |
| 10 | Trolley | VESKEN | `bath` | 106 | done, 1 item <!-- vesken_trolley* --> |
| 11 | High cabinet | NYSJÖN | `bath` | 84 | done, 2 items <!-- nysjon_high* nysjon_laundry* --> |
| 12 | Wash-basin base cabinet | NYSJÖN | `bath` | 267 | done, 2 items <!-- nysjon_wash* --> |
| 13 | Mirror cabinet | HEMNES | `bath` | - | done, 2 items |
| 14 | Wash-stand | GODMORGON | `bath` | - | dropped (IKEA UK no longer sells it), replaced by 42 |
| 15 | Mirror cabinet | ENHET | `bath` | 120 | done, 2 items |
| 16 | Cabinet | LILLÅNGEN | `bath` | - | dropped (IKEA UK no longer sells it), replaced by 43 |
| 17 | Shelving unit | RÅGRUND | `bath` | - | done, 2 items |
| 18 | Children's table with 2 chairs | LÄTT | `kids` | 93 | done, 1 item |
| 19 | Children's table | FLISAT | `kids` | 133 | done, 2 items |
| 20 | Children's chair | MAMMUT | `kids` | 182 | done, 3 items |
| 21 | Children's stool | FÖRSIKTIG | `kids` | 128 | done, 1 item |
| 22 | Children's desk chair | LOBERGET / SIBBEN | `kids` | 48 | done, 1 item |
| 23 | Cot | GULLIVER | `kids` | 216 | done, 1 item <!-- gulliver_cot* --> |
| 24 | Changing table | GULLIVER | `kids` | 217 | done, 1 item <!-- gulliver_changing* --> |
| 25 | Cot | SNIGLAR | `kids` | 224 | done, 2 items <!-- sniglar_cot* sniglar_bed* --> |
| 26 | Changing table | SNIGLAR | `kids` | 285 | done, 1 item <!-- sniglar_changing* --> |
| 27 | Bunk bed frame | TUFFING | `kids` | 50 | done, 2 items |
| 28 | Bunk bed frame | SVÄRTA | `kids` | - | done, 1 item <!-- svarta_bunk* --> |
| 29 | Storage combination | TROFAST | `kids` | - | done, 4 items |
| 30 | Storage combination | SMÅSTAD | `kids` | - | done, 3 items <!-- smastad_storage* smastad_bench* --> |
| 31 | Soft toy shark | BLÅHAJ | `kids` | 90 | done, 2 items |
| 32 | Soft toy bear | DJUNGELSKOG | `kids` | 143 | done, 1 item |
| 33 | Bed tent | ELDFLUGA | `kids` | 42 | done, 1 item |
| 34 | Box | SKUBB | `storage` | 109 | done, 2 items |
| 35 | Box | DRÖNA | `storage` | 113 | done, 2 items |
| 36 | Shelving unit | IVAR | `storage` | - | done, 4 items |
| 37 | Shelving unit | BROR | `storage` | - | done, 3 items |
| 38 | Shoe rack | MACKAPÄR | `storage` | 277 | done, 2 items |
| 39 | Shoe cabinet | HEMNES | `storage` | - | dropped (IKEA UK no longer sells it), replaced by 44 |
| 40 | Rack with knobs | HÖVOLM | `storage` | 148 | done, 1 item |
| 41 | Desk | MITTZON | `office` | - | done, 3 items |
| 42 | Wash-stand | TÄNNFORSEN | `bath` | - | done, 2 items <!-- tannforsen_wash* --> |
| 43 | High cabinet | TÄNNFORSEN | `bath` | - | done, 1 item <!-- tannforsen_high* --> |
| 44 | Shoe cabinet | STÄLL | `storage` | - | done, 2 items |

## Accessories

Accessories (#106 to #108) are listed by batch below, so batches do not overlap. Skip anything already in the pack.

### Batch A1 - Lamps (#106)

IKEA UK lamps beyond the furniture batches: table, desk and work lamps, floor lamps and uplighters, pendants, ceiling lamps and
track, wall lamps and LED strips. Sizes from the IKEA UK product pages (30 October 2026). Every lamp has a `light` and glowing
parts. Models already in the pack from the earlier batches (ÅRSTID, HEKTAR floor lamp, KAPPELAND, LAUTERS, NÄVLINGE clamp spotlight,
ÖKENSAND, SINNERLIG pendant, SOLKLINT, STOCKHOLM 2025 floor lamp, STRÅLA, UPPLYST, VARMBLIXT, VINDKAST) are not repeated.
BRYNE (named in the ticket) is no longer sold at IKEA UK and was dropped. Where IKEA does not give a measure on the page (the TERTIAL and
IKEA PS 2014 shade heights, the STOCKHOLM 2025 shade heights, the BÄVE track height, the pendants' hanging drop) it is estimated.

| # | Model | IKEA name | Group | Best-seller rank | Status |
| --- | --- | --- | --- | --- | --- |
| 1 | Table lamp | NYMÅNE | `lamp` | - | done, 1 item <!-- nymane_table* --> |
| 2 | Work lamp with wireless charging | NYMÅNE | `lamp` | - | done, 1 item <!-- nymane_work* --> |
| 3 | Work lamp | RANARP | `lamp` | - | done, 1 item <!-- ranarp_work* --> |
| 4 | Work lamp | TERTIAL | `lamp` | - | done, 1 item |
| 5 | Work lamp | FORSÅ | `lamp` | - | done, 1 item |
| 6 | LED work lamp | NÄVLINGE | `lamp` | - | done, 1 item <!-- navlinge_led_work* --> |
| 7 | Table lamp | LAMPAN | `lamp` | - | done, 1 item |
| 8 | Table lamp | FADO | `lamp` | - | done, 1 item |
| 9 | Table lamp (41 and 56 cm) | RINGSTA / SKAFTET | `lamp` | - | done, 2 items <!-- ringsta_skaftet_table* --> |
| 10 | Desk lamp | SAMBORD | `lamp` | - | done, 1 item <!-- sambord_desk* --> |
| 11 | Desk lamp | RÖDFLIK | `lamp` | - | done, 1 item |
| 12 | Table lamp | BLIDVÄDER | `lamp` | - | done, 1 item |
| 13 | Floor/reading lamp | RANARP | `lamp` | - | done, 1 item <!-- ranarp_floor* --> |
| 14 | Floor lamp with 3 spots | NYMÅNE | `lamp` | - | done, 1 item <!-- nymane_floor* --> |
| 15 | Floor lamp | SINNERLIG | `lamp` | - | done, 1 item <!-- sinnerlig_floor* --> |
| 16 | Floor uplighter | TÅGARP | `lamp` | - | done, 1 item |
| 17 | Floor lamp | RINGSTA / SKAFTET | `lamp` | - | done, 1 item <!-- ringsta_skaftet_floor* --> |
| 18 | Arched floor lamp | SKOTTORP / SKAFTET | `lamp` | - | done, 1 item |
| 19 | Floor lamp | KINNAHULT | `lamp` | - | done, 1 item |
| 20 | Floor lamp, height adjustable | NYFORS | `lamp` | - | done, 1 item |
| 21 | Floor uplighter/reading lamp | ISJAKT | `lamp` | - | done, 1 item |
| 22 | Floor lamp | SIMRISHAMN | `lamp` | - | done, 1 item <!-- simrishamn_floor* --> |
| 23 | LED pendant lamp | NYMÅNE | `lamp` | - | done, 1 item <!-- nymane_led_pendant* --> |
| 24 | Pendant lamp | RANARP | `lamp` | - | done, 1 item <!-- ranarp_pendant* --> |
| 25 | Pendant lamp | SKURUP | `lamp` | - | done, 1 item |
| 26 | Pendant lamp | HEKTAR | `lamp` | - | done, 1 item <!-- hektar_pendant* --> |
| 27 | Pendant lamp | IKEA PS 2014 | `lamp` | - | done, 1 item |
| 28 | Pendant lamp (textile 50 and glass 54 cm) | STOCKHOLM 2025 | `lamp` | - | done, 2 items <!-- stockholm_2025_pendant* --> |
| 29 | Pendant lamp, 3-armed | SIMRISHAMN | `lamp` | - | done, 1 item <!-- simrishamn_pendant* --> |
| 30 | Pendant lamp with 3 lamps | SAMBORD | `lamp` | - | done, 1 item <!-- sambord_pendant* --> |
| 31 | LED ceiling lamp | VIRRMO | `lamp` | - | done, 1 item |
| 32 | LED ceiling lamp | NYMÅNE | `lamp` | - | done, 1 item <!-- nymane_led_ceiling* --> |
| 33 | LED ceiling lamp | KABOMBA | `lamp` | - | done, 1 item |
| 34 | Ceiling lamp | NÖSUND | `lamp` | - | done, 1 item |
| 35 | Ceiling spotlight with 4 spots | NYMÅNE | `lamp` | - | done, 1 item <!-- nymane_ceiling_spotlight* --> |
| 36 | LED ceiling track, 5 spots | BÄVE | `lamp` | - | done, 1 item |
| 37 | Wall lamp | SINNERLIG | `lamp` | - | done, 1 item <!-- sinnerlig_wall* --> |
| 38 | Wall up/downlighter | NYMÅNE | `lamp` | - | done, 1 item <!-- nymane_wall* --> |
| 39 | Wall/clamp spotlight | RANARP | `lamp` | - | done, 1 item <!-- ranarp_wall* --> |
| 40 | LED lighting strip, 4 m | ORMANÄS | `lamp` | - | done, 1 item |
| 41 | LED lighting strip with USB, 3 m | KABBLEKA | `lamp` | - | done, 1 item |
| 42 | LED worktop/wardrobe lighting strip with sensor | SKYDRAG | `lamp` | - | done, 1 item |

### Batch A2 - Mirrors and frames (#107)

Where a model already had items from batches 1 to 3 (LINDBYN, STOCKHOLM), only the missing sizes
are new and they join the same `family`. RIBBA, MOSSEBO and a "MÅLA" picture ledge are not in the IKEA UK range any more,
so the UK range stands in: RÖDALM, LOMVIKEN and SANNAHED frames, NORDHÄGG, MÅLERÅS, DAGGKAPRIFOL and MELLÖSA ledges.
Depths marked "est." were not on any page we could read.

| # | Model | IKEA name | Group | Items | Status |
| --- | --- | --- | --- | --- | --- |
| 1 | Mirror, thin frame (more sizes) | LINDBYN | `deco` | 80x80, 40x130, round 50 | done, 3 items <!-- lindbyn_mirror_80x80 lindbyn_mirror_40x130 lindbyn_mirror_round_50 --> |
| 2 | Frameless mirror | LETTAN | `deco` | 60x95, 80x95, 100x95 | done, 3 items |
| 3 | Standing mirror, ash frame | IKORNNES | `deco` | 52x167 (depth est.) | done, 1 item |
| 4 | Full-length mirror, framed | TOFTBYN | `deco` | 75x165 (depth est.) | done, 1 item |
| 5 | Slim framed mirror | LILJETRÄD | `deco` | 30x115 | done, 1 item |
| 6 | Small adhesive mirror | LÖNSÅS | `deco` | 21x30 | done, 1 item |
| 7 | Plain mirror | LÄRBRO | `deco` | 48x120, 20x120, 48x60 (depth est.) | done, 3 items |
| 8 | Wooden-frame mirror | DVÄRGSYREN | `deco` | 28x37, 40x50 | done, 2 items |
| 9 | Round mirror, aluminium frame | EDSGARN | `deco` | 80 | done, 1 item |
| 10 | Round mirror (more sizes) | STOCKHOLM | `deco` | 60 | done, 1 item <!-- stockholm_mirror_60 --> |
| 11 | Mirror tiles, set of 4 | BLODLÖNN | `deco` | 4 x 30x30 | done, 1 item |
| 12 | Double-sided vanity mirror | TRENSUM | `deco` | 17x33 | done, 1 item |
| 13 | Picture frame, slim | FISKBO | `frame` | 21x30, 30x40, 50x70 | done, 3 items |
| 14 | Picture frame with mount | KNOPPÄNG | `frame` | 30x40, 50x70 | done, 2 items |
| 15 | Aluminium picture frame | LOMVIKEN | `frame` | 50x70, 61x91 | done, 2 items |
| 16 | Wood-effect picture frame | RÖDALM | `frame` | 30x40, 50x70 | done, 2 items <!-- roedalm_frame* --> |
| 17 | Collage frame | RÖDALM | `frame` | 3 pictures (55x28), 9 pictures (46x61) | done, 2 items <!-- roedalm_collage* --> |
| 18 | Deep box frame | SANNAHED | `frame` | 50x50 | done, 1 item |
| 19 | Pine picture ledge | NORDHÄGG | `deco` | 100 (depth est.) | done, 1 item |
| 20 | Bamboo picture ledge | MÅLERÅS | `deco` | 75 (depth est.) | done, 1 item |
| 21 | Narrow picture ledge | DAGGKAPRIFOL | `deco` | 49 (depth est.) | done, 1 item |
| 22 | Clear acrylic picture ledge | MELLÖSA | `deco` | 60 (depth est.) | done, 1 item |

MOSSLANDA ledges (batch 2) and the PJÄTTERYD picture sets are already in. Photo frames carry a placeholder print (a mount
board and a muted colour block), as the shop shows them.

### Batch A3 - Decor, textiles and storage (#108)

Sizes from the IKEA UK product pages (30 Oct 2026). Rugs, curtains and blinds are drawn in the
`fabric` role, pots in `pot`, cushions in `cushion`. Hung curtain widths are half the cloth width, as for VILBORG.
Estimated because IKEA UK does not publish them: wall clock depth (TROMMA), tray heights (GLATTIS, SKALA), the
brackets of the BERGSHULT shelves, the TJUSIG rack's slat detail and the SAMVERKA dish height.

| # | Model | IKEA name | Group | Status |
| --- | --- | --- | --- | --- |
| 1 | Vase, clear glass 30 cm | BERÄKNA | `vase` | done, 1 item |
| 2 | Vase, white 22 cm | STILREN | `vase` | done, 2 items |
| 3 | Vase, beige 22 cm | PÄRLHÄGG | `vase` | done, 1 item |
| 4 | Plant pot, 24 cm | SOJABÖNA | `plant` | done, 1 item |
| 5 | Plant pot, in/outdoor 19 cm | HASSELBUKETT | `plant` | done, 2 items |
| 6 | Plant pot, in/outdoor 9 cm | FÖRENLIG | `plant` | done, 1 item |
| 7 | Artificial bouquet, eucalyptus 60 cm | SMYCKA | `plant` | done, 1 item |
| 8 | Candlestick, glass/gold-colour 19 cm | KUNGSTÄRNA | `candle` | done, 2 items |
| 9 | Candlestick for 2 candles, silver-colour 20 cm | SILVERPÄRON | `candle` | done, 1 item |
| 10 | Tealight holder, white 8 cm | SAMVERKA | `candle` | done, 2 items |
| 11 | Unscented pillar candle, natural 19 cm | FENOMEN | `candle` | done, 2 items |
| 12 | Scented candle in glass 12 hr | HÖKGÖK | `candle` | done, 1 item |
| 13 | Wall clock, white 25 cm | TROMMA | `deco` | done, 1 item |
| 14 | Wall clock, black 38 cm | BONDIS | `deco` | done, 1 item |
| 15 | Wall clock, black 59 cm | BRAVUR | `deco` | done, 1 item |
| 16 | Alarm clock, black 10 cm | DEKAD | `deco` | done, 1 item |
| 17 | Cushion cover 50x50 cm | GURLI | `cushion` | done, 2 items |
| 18 | Cushion cover 40x58 cm | SANELA | `cushion` | done, 1 item |
| 19 | Round cushion 38 cm | SYRENBUSKE | `cushion` | done, 1 item |
| 20 | Throw 150x200 cm, folded | VALLKRASSING | `throw` | done, 1 item |
| 21 | Throw 130x170 cm, spread out | GUNNEMOR | `throw` | done, 1 item |
| 22 | Rug, flatwoven 80x150 cm | LOHALS | `deco` | done, 2 items |
| 23 | Rug, high pile 160x230 cm | ÄRENDE | `deco` | done, 1 item |
| 24 | Rug, flatwoven 120x180 cm | TIPHEDE | `deco` | done, 1 item |
| 25 | Rug, flatwoven in/outdoor 60x150 cm | MORUM | `deco` | done, 2 items |
| 26 | Block-out curtains, 1 pair 145x250 cm | MAJGULL | `deco` | done, 1 item |
| 27 | Sheer curtain, 1 piece 300x250 cm | STENFRÖ | `deco` | done, 1 item |
| 28 | Room darkening curtains, 1 pair 145x250 cm, eyelets | ANNAKAJSA | `deco` | done, 1 item |
| 29 | Block-out roller blind 100x195 cm | FRIDANS | `deco` | done, 2 items |
| 30 | Roller blind 100x195 cm | SANDVEDEL | `deco` | done, 1 item |
| 31 | Box with lid 26x35x15 cm | KUGGIS | `storage` | done, 3 items |
| 32 | Box with lid 38x25x15 cm | SOCKERBIT | `storage` | done, 2 items |
| 33 | Box with lid, transparent 57x39x28 cm | SAMLA | `storage` | done, 2 items |
| 34 | Basket, rattan 32x34x32 cm | BRANÄS | `storage` | done, 2 items |
| 35 | Basket, water hyacinth 35x25x25 cm | TÄTING | `storage` | done, 1 item |
| 36 | Basket, natural 25 cm | TJABBIG | `storage` | done, 1 item |
| 37 | Wall shelf 80x20 cm | BERGSHULT / PERSHULT | `storage` | done, 1 item |
| 38 | Wall shelf 120x30 cm | BERGSHULT / SANDSHULT | `storage` | done, 1 item |
| 39 | Wall shelf 110x26 cm | LACK | `storage` | done, 1 item <!-- lack_wall_shelf_110x26 --> |
| 40 | Wall shelf, rattan 60x20x30 cm | FRYKSÅS | `storage` | done, 1 item |
| 41 | Rack with 5 hooks 50 cm | LANDKRABBA | `storage` | done, 1 item |
| 42 | Hat rack 79 cm | TJUSIG | `storage` | done, 1 item |
| 43 | Hook, black 7 cm | HULTARP | `storage` | done, 1 item |
| 44 | Hanger for door, white 35 cm | ENUDDEN | `storage` | done, 1 item |
| 45 | Tray, brass-colour 38 cm | GLATTIS | `tray` | done, 1 item |
| 46 | Tray, birch 44 cm | SKALA | `tray` | done, 1 item |

### Additions (run 6)

| # | Model | IKEA name | Group | Status |
| --- | --- | --- | --- | --- |
| 1 | Coffee table with mesh shelf 90x46 cm | FJÄLLBO | `table` | done, 1 item |
| 2 | Shelving unit with mesh shelf 100x136 cm | FJÄLLBO | `storage` | done, 1 item |
| 3 | Rattan wing chair, in/outdoor 68x67x80 cm | RISHOLMEN | `seating` | done, 1 item |
| 4 | Coffee table 60x60 cm, black-blue | SKRUVBY | `table` | done, 1 item |
| 5 | Bookcase with 6 drawers, white/birch, 60x57x181 cm | SMÅSTAD / PLATSA | `kids` | done, 1 item <!-- smastad_platsa_bookcase* --> |
| 6 | Wardrobe with 2 doors, white/birch, 60x57x181 cm | SMÅSTAD / PLATSA | `kids` | done, 1 item <!-- smastad_platsa_wardrobe* --> |

## Next 200

Selection on 1 January 2027. B is the position on [IKEA UK’s best-seller list](https://www.ikea.com/gb/en/cat/best-sellers/).
C is the product position in the linked UK category sorted by Most popular. Both count product cards before filtering.
The first qualifying size represents a range. Positions are snapshots, not sales figures. The row numbers show build order.
Archived UK items are unranked. [IKEA UK confirms the retirement of SYMFONISK](https://www.ikea.com/gb/en/customer-service/knowledge/articles/7dc52e1f-6c8d-4d28-b075-46c7338dg1fg.html).
The model links lead to product measurements. Numbered links beside a model lead to its other UK articles.
Run `python tools/gen_ikea_next.py` and then `python tools/build_bundled.py` to regenerate the expansion.
The sizes in `tools/ikea_sizes.py` are in centimetres. Thin mats keep their measured thickness in the drawing
and label inside the pack format's minimum 10 mm placement box.

### Batch N1 – Storage boxes and laundry

| # | Model | IKEA name | Group | UK list | Status |
| --- | --- | --- | --- | --- | --- |
| 1 | [Clothes storage case](https://www.ikea.com/gb/en/p/paerkla-storage-case-50395382/) · [00601105](https://www.ikea.com/gb/en/p/paerkla-storage-case-00601105/) | PÄRKLA | `storage` | B8 | done, 2 items <!-- parkla_storage_case_* --> |
| 2 | [Zip storage bag](https://www.ikea.com/gb/en/p/dimpa-storage-bag-transparent-10056770/) | DIMPA | `storage` | B31 | done, 1 item <!-- dimpa_zip_storage_bag_* --> |
| 3 | [Insulated picnic bag](https://www.ikea.com/gb/en/p/frakta-cool-bag-blue-50448069/) | FRAKTA | `storage` | B40 | done, 1 item <!-- frakta_picnic_bag_* --> |
| 4 | [Open organiser](https://www.ikea.com/gb/en/p/nojig-organiser-plastic-beige-20468105/) · [60477037](https://www.ikea.com/gb/en/p/nojig-organiser-plastic-beige-60477037/) [70457487](https://www.ikea.com/gb/en/p/nojig-organiser-plastic-beige-70457487/) [50468104](https://www.ikea.com/gb/en/p/nojig-organiser-plastic-beige-50468104/) | NOJIG | `storage` | B56 | done, 4 items <!-- nojig_open_organiser_* --> |
| 5 | [Striped laundry sack](https://www.ikea.com/gb/en/p/klunka-laundry-bag-white-black-50364371/) | KLUNKA | `household` | B83 | done, 1 item <!-- klunka_laundry_sack_* --> |
| 6 | [Magazine file](https://www.ikea.com/gb/en/p/tjabba-magazine-file-white-10492455/) | TJABBA | `office` | B84 | done, 1 item <!-- tjabba_magazine_file_* --> |
| 7 | [Underbed storage case](https://www.ikea.com/gb/en/p/skubb-storage-case-white-20591049/) · [60591047](https://www.ikea.com/gb/en/p/skubb-storage-case-white-60591047/) [10591059](https://www.ikea.com/gb/en/p/skubb-storage-case-white-10591059/) | SKUBB | `storage` | B94 | done, 3 items <!-- skubb_storage_case_* --> |
| 8 | [Lidded storage box](https://www.ikea.com/gb/en/p/vattentrag-box-with-lid-20551091/) | VATTENTRÅG | `storage` | B108 | done, 1 item <!-- vattentrag_storage_box_* --> |
| 9 | [Small storage basket](https://www.ikea.com/gb/en/p/plogsvaeng-storage-basket-white-20593454/) · [30641435](https://www.ikea.com/gb/en/p/plogsvaeng-storage-basket-white-30641435/) | PLOGSVÄNG | `storage` | [C5](https://www.ikea.com/gb/en/cat/storage-boxes-10797/?sort=MOST_POPULAR) | done, 2 items <!-- plogsvang_storage_basket_* --> |
| 10 | [Packing box](https://www.ikea.com/gb/en/p/dundergubbe-moving-box-brown-40534562/) | DUNDERGUBBE | `storage` | [C8](https://www.ikea.com/gb/en/cat/storage-boxes-10797/?sort=MOST_POPULAR) | done, 1 item <!-- dundergubbe_packing_box_* --> |
| 11 | [Slatted crate](https://www.ikea.com/gb/en/p/knagglig-box-pine-10292357/) · [70292359](https://www.ikea.com/gb/en/p/knagglig-box-pine-70292359/) | KNAGGLIG | `storage` | [C10](https://www.ikea.com/gb/en/cat/storage-boxes-10797/?sort=MOST_POPULAR) | done, 2 items <!-- knagglig_slatted_crate_* --> |
| 12 | [Archive box](https://www.ikea.com/gb/en/p/pappis-box-with-lid-brown-00100467/) | PAPPIS | `storage` | [C14](https://www.ikea.com/gb/en/cat/storage-boxes-10797/?sort=MOST_POPULAR) | done, 1 item <!-- pappis_archive_box_* --> |
| 13 | [Fabric storage case](https://www.ikea.com/gb/en/p/purrpingla-storage-case-textile-beige-00612255/) · [30612254](https://www.ikea.com/gb/en/p/purrpingla-storage-case-textile-beige-30612254/) | PURRPINGLA | `storage` | [C19](https://www.ikea.com/gb/en/cat/storage-boxes-10797/?sort=MOST_POPULAR) | done, 2 items <!-- purrpingla_storage_case_* --> |
| 14 | [Woven cube basket](https://www.ikea.com/gb/en/p/labbsal-basket-handmade-water-hyacinth-80500796/) | LABBSAL | `storage` | [C2](https://www.ikea.com/gb/en/cat/baskets-16201/?sort=MOST_POPULAR) | done, 1 item <!-- labbsal_woven_cube_basket_* --> |
| 15 | [Foldable storage cube](https://www.ikea.com/gb/en/p/gnabbas-basket-60400298/) | GNABBAS | `storage` | [C4](https://www.ikea.com/gb/en/cat/baskets-16201/?sort=MOST_POPULAR) | done, 1 item <!-- gnabbas_storage_cube_* --> |
| 16 | [Sedge cube basket](https://www.ikea.com/gb/en/p/knipsa-basket-sedge-20110540/) | KNIPSA | `storage` | [C5](https://www.ikea.com/gb/en/cat/baskets-16201/?sort=MOST_POPULAR) | done, 1 item <!-- knipsa_sedge_cube_basket_* --> |
| 17 | [Round basket](https://www.ikea.com/gb/en/p/kaelken-basket-jute-60624038/) | KÄLKEN | `storage` | [C6](https://www.ikea.com/gb/en/cat/baskets-16201/?sort=MOST_POPULAR) | done, 1 item <!-- kalken_round_basket_* --> |
| 18 | [Woven storage basket](https://www.ikea.com/gb/en/p/lustigkurre-basket-natural-water-hyacinth-seagrass-30457328/) | LUSTIGKURRE | `storage` | [C7](https://www.ikea.com/gb/en/cat/baskets-16201/?sort=MOST_POPULAR) | done, 1 item <!-- lustigkurre_storage_basket_* --> |
| 19 | [Rectangular basket](https://www.ikea.com/gb/en/p/bekna-basket-plastic-rattan-10513392/) | BEKNA | `storage` | [C9](https://www.ikea.com/gb/en/cat/baskets-16201/?sort=MOST_POPULAR) | done, 1 item <!-- bekna_rectangular_basket_* --> |
| 20 | [Willow basket](https://www.ikea.com/gb/en/p/byholma-basket-grey-00159014/) | BYHOLMA | `storage` | [C10](https://www.ikea.com/gb/en/cat/baskets-16201/?sort=MOST_POPULAR) | done, 1 item <!-- byholma_willow_basket_* --> |
| 21 | [Folding sedge basket](https://www.ikea.com/gb/en/p/fladis-basket-sedge-60322173/) | FLÅDIS | `storage` | [C11](https://www.ikea.com/gb/en/cat/baskets-16201/?sort=MOST_POPULAR) | done, 2 items <!-- fladis_sedge_basket_* --> |
| 22 | [Jute basket](https://www.ikea.com/gb/en/p/ljungan-basket-70527881/) | LJUNGAN | `storage` | [C13](https://www.ikea.com/gb/en/cat/baskets-16201/?sort=MOST_POPULAR) | done, 1 item <!-- ljungan_jute_basket_* --> |
| 23 | [Laundry bag](https://www.ikea.com/gb/en/p/paerkla-laundry-bag-white-20632257/) | PÄRKLA | `household` | [C2](https://www.ikea.com/gb/en/cat/laundry-baskets-20601/?sort=MOST_POPULAR) | done, 1 item <!-- parkla_laundry_bag_* --> |
| 24 | [Laundry bag on stand](https://www.ikea.com/gb/en/p/purrpingla-laundry-bag-with-stand-beige-40609406/) | PURRPINGLA | `household` | [C4](https://www.ikea.com/gb/en/cat/laundry-baskets-20601/?sort=MOST_POPULAR) | done, 1 item <!-- purrpingla_bag_on_stand_* --> |
| 25 | [Laundry hamper](https://www.ikea.com/gb/en/p/branaes-laundry-basket-with-lining-rattan-20214731/) | BRANÄS | `household` | [C10](https://www.ikea.com/gb/en/cat/laundry-baskets-20601/?sort=MOST_POPULAR) | dropped (already in the pack) |

### Batch N2 – Everyday accessories

| # | Model | IKEA name | Group | UK list | Status |
| --- | --- | --- | --- | --- | --- |
| 1 | [Glass serving bowl](https://www.ikea.com/gb/en/p/blanda-serving-bowl-clear-glass-90057252/) | BLANDA | `kitchen` | B10 | done, 1 item <!-- blanda_glass_serving_bowl_* --> |
| 2 | [Roasting pan with rack](https://www.ikea.com/gb/en/p/koncis-roasting-tin-with-grill-rack-stainless-steel-10099053/) | KONCIS | `kitchen` | B13 | done, 1 item <!-- koncis_pan_with_rack_* --> |
| 3 | [Ceramic bowl](https://www.ikea.com/gb/en/p/ikea-365-bowl-rounded-sides-white-20278351/) · [50258950](https://www.ikea.com/gb/en/p/ikea-365-bowl-rounded-sides-white-50258950/) [80279687](https://www.ikea.com/gb/en/p/ikea-365-bowl-rounded-sides-white-80279687/) | IKEA 365+ | `kitchen` | B20 | done, 3 items <!-- ikea365_ceramic_bowl_* --> |
| 4 | [Desk footrest](https://www.ikea.com/gb/en/p/dagotto-foot-rest-black-40240989/) | DAGOTTO | `office` | B36 | done, 1 item <!-- dagotto_desk_footrest_* --> |
| 5 | [Adjustable pan lid rack](https://www.ikea.com/gb/en/p/variera-pot-lid-organiser-stainless-steel-70154800/) | VARIERA | `kitchen` | B42 | done, 2 items <!-- variera_pan_lid_rack_* --> |
| 6 | [Laptop riser](https://www.ikea.com/gb/en/p/stenerik-laptop-support-30564012/) | STENERIK | `office` | B47 | done, 1 item <!-- stenerik_laptop_riser_* --> |
| 7 | [Steel utensil pot](https://www.ikea.com/gb/en/p/ordning-cutlery-stand-stainless-steel-30011832/) | ORDNING | `kitchen` | B54 | done, 1 item <!-- ordning_steel_utensil_pot_* --> |
| 8 | [Rotating fridge tray](https://www.ikea.com/gb/en/p/snurrad-storage-turntable-transparent-90506104/) | SNURRAD | `kitchen` | B61 | done, 1 item <!-- snurrad_fridge_tray_* --> |
| 9 | [Soft football](https://www.ikea.com/gb/en/p/sparka-soft-toy-football-black-white-20506763/) | SPARKA | `kids` | B67 | done, 1 item <!-- sparka_soft_football_* --> |
| 10 | [Padded chair cushion](https://www.ikea.com/gb/en/p/malinda-chair-cushion-light-beige-00202692/) | MALINDA | `cushion` | B91 | done, 1 item <!-- malinda_chair_cushion_* --> |
| 11 | [Potty](https://www.ikea.com/gb/en/p/lockig-childrens-potty-white-turquoise-40591581/) | LOCKIG | `kids` | B102 | done, 1 item <!-- lockig_potty_* --> |
| 12 | [Wall bag dispenser](https://www.ikea.com/gb/en/p/variera-plastic-bag-dispenser-white-80010222/) | VARIERA | `kitchen` | B104 | done, 1 item <!-- variera_wall_bag_dispenser_* --> |
| 13 | [Glass tealight cup](https://www.ikea.com/gb/en/p/finsmak-tealight-holder-clear-glass-00470982/) | FINSMAK | `candle` | B110 | done, 1 item <!-- finsmak_glass_tealight_cup_* --> |
| 14 | [Woven planter](https://www.ikea.com/gb/en/p/fridfull-plant-pot-water-hyacinth-90155870/) · [90628285](https://www.ikea.com/gb/en/p/fridfull-plant-pot-water-hyacinth-90628285/) [70513412](https://www.ikea.com/gb/en/p/fridfull-plant-pot-water-hyacinth-70513412/) | FRIDFULL | `plant` | B112 | done, 3 items <!-- fridfull_woven_planter_* --> |
| 15 | [Shoe stacker](https://www.ikea.com/gb/en/p/murvel-shoe-organiser-grey-20434832/) · [60611366](https://www.ikea.com/gb/en/p/murvel-shoe-organiser-grey-60611366/) | MURVEL | `storage` | B139 | done, 2 items <!-- murvel_shoe_stacker_* --> |
| 16 | [Fluted vase](https://www.ikea.com/gb/en/p/padrag-vase-clear-glass-10470991/) | PÅDRAG | `vase` | B148 | done, 1 item <!-- padrag_fluted_vase_* --> |
| 17 | [Smart home hub](https://www.ikea.com/gb/en/p/dirigera-hub-for-smart-products-white-smart-50503409/) | DIRIGERA | `tech` | B149 | done, 1 item <!-- dirigera_smart_home_hub_* --> |
| 18 | [Pencil lamp](https://www.ikea.com/gb/en/p/pelarboj-led-table-lamp-multicolour-90423019/) | PELARBOJ | `lamp` | B157 | done, 1 item <!-- pelarboj_pencil_lamp_* --> |
| 19 | [Patterned planter](https://www.ikea.com/gb/en/p/chiafroen-plant-pot-white-00441904/) · [60475793](https://www.ikea.com/gb/en/p/chiafroen-plant-pot-in-outdoor-white-60475793/) | CHIAFRÖN | `plant` | B171 | done, 2 items <!-- chiafron_patterned_planter_* --> |
| 20 | [Basket planter](https://www.ikea.com/gb/en/p/ragkorn-plant-pot-in-outdoor-dark-grey-beige-00407556/) · [40407559](https://www.ikea.com/gb/en/p/ragkorn-plant-pot-in-outdoor-dark-grey-beige-40407559/) | RÅGKORN | `plant` | B188 | done, 2 items <!-- ragkorn_basket_planter_* --> |
| 21 | [Framed tealight holder](https://www.ikea.com/gb/en/p/paerlband-tealight-holder-gold-colour-50348545/) | PÄRLBAND | `candle` | B190 | done, 1 item <!-- parlband_tealight_holder_* --> |
| 22 | [Woven dog bed](https://www.ikea.com/gb/en/p/utsadd-dog-bed-rattan-70570884/) | UTSÅDD | `pets` | B229 | done, 1 item <!-- utsadd_woven_dog_bed_* --> |
| 23 | [Vanity light bar](https://www.ikea.com/gb/en/p/ledsjoe-led-wall-lamp-stainless-steel-80529790/) | LEDSJÖ | `lamp` | B261 | done, 1 item <!-- ledsjo_vanity_light_bar_* --> |
| 24 | [Mirror light strip](https://www.ikea.com/gb/en/p/musik-wall-lamp-chrome-plated-20400016/) | MUSIK | `lamp` | B272 | done, 1 item <!-- musik_mirror_light_strip_* --> |
| 25 | [Recycling bin](https://www.ikea.com/gb/en/p/hallbar-bin-with-lid-light-grey-90432194/) · [80398058](https://www.ikea.com/gb/en/p/hallbar-bin-with-lid-light-grey-80398058/) [20420203](https://www.ikea.com/gb/en/p/hallbar-bin-with-lid-light-grey-20420203/) [50420206](https://www.ikea.com/gb/en/p/hallbar-bin-with-lid-light-grey-50420206/) | HÅLLBAR | `household` | B273 | done, 4 items <!-- hallbar_recycling_bin_* --> |

### Batch N3 – Shelves and cabinets

| # | Model | IKEA name | Group | UK list | Status |
| --- | --- | --- | --- | --- | --- |
| 1 | [Panelled cupboard](https://www.ikea.com/gb/en/p/havsta-cabinet-with-plinth-white-00529242/) | HAVSTA | `storage` | B126 | done, 1 item <!-- havsta_panelled_cupboard_* --> |
| 2 | [Steel shelves](https://www.ikea.com/gb/en/p/hyllis-shelving-unit-in-outdoor-00278578/) · [30428326](https://www.ikea.com/gb/en/p/hyllis-shelving-unit-in-outdoor-30428326/) | HYLLIS | `storage` | B239 | done, 2 items <!-- hyllis_steel_shelves_* --> |
| 3 | [Slim bookcase](https://www.ikea.com/gb/en/p/baggebo-bookcase-white-20436713/) | BAGGEBO | `storage` | [C12](https://www.ikea.com/gb/en/cat/bookcases-10382/?sort=MOST_POPULAR) | done, 1 item <!-- baggebo_slim_bookcase_* --> |
| 4 | [Pine bookcase](https://www.ikea.com/gb/en/p/hemnes-bookcase-white-stain-light-brown-60413502/) | HEMNES | `storage` | [C14](https://www.ikea.com/gb/en/cat/bookcases-10382/?sort=MOST_POPULAR) | done, 1 item <!-- hemnes_pine_bookcase_* --> |
| 5 | [Cube shelves on a stand](https://www.ikea.com/gb/en/p/kallax-shelving-unit-with-underframe-black-brown-black-s29442677/) | KALLAX | `storage` | [C15](https://www.ikea.com/gb/en/cat/bookcases-10382/?sort=MOST_POPULAR) | done, 1 item <!-- kallax_shelves_on_a_stand_* --> |
| 6 | [Bookcase with drawers](https://www.ikea.com/gb/en/p/brimnes-bookcase-white-90301225/) | BRIMNES | `storage` | [C16](https://www.ikea.com/gb/en/cat/bookcases-10382/?sort=MOST_POPULAR) | done, 1 item <!-- brimnes_with_drawers_* --> |
| 7 | [Bookcase with panel doors](https://www.ikea.com/gb/en/p/billy-oxberg-bookcase-with-doors-white-s49280042/) · [s29281066](https://www.ikea.com/gb/en/p/billy-oxberg-bookcase-with-doors-white-s29281066/) [s69287392](https://www.ikea.com/gb/en/p/billy-oxberg-bookcase-with-door-white-s69287392/) [s79304126](https://www.ikea.com/gb/en/p/billy-oxberg-bookcase-with-doors-white-s79304126/) [s59304127](https://www.ikea.com/gb/en/p/billy-oxberg-bookcase-with-doors-white-s59304127/) | BILLY / OXBERG | `storage` | [C20](https://www.ikea.com/gb/en/cat/bookcases-10382/?sort=MOST_POPULAR) | done, 7 items <!-- billy_with_panel_doors_* --> |
| 8 | [Open shelf unit](https://www.ikea.com/gb/en/p/besta-shelving-unit-with-5-shelves-white-s09590409/) | BESTÅ | `storage` | [C23](https://www.ikea.com/gb/en/cat/bookcases-10382/?sort=MOST_POPULAR) | done, 1 item <!-- besta_open_shelf_unit_* --> |
| 9 | [Mesh side shelving](https://www.ikea.com/gb/en/p/baggebo-shelving-unit-metal-white-50481172/) | BAGGEBO | `storage` | [C22](https://www.ikea.com/gb/en/cat/shelving-units-11465/?sort=MOST_POPULAR) | done, 1 item <!-- baggebo_mesh_side_shelving_* --> |
| 10 | [Wood and steel wall shelf](https://www.ikea.com/gb/en/p/fjaellbo-wall-shelf-black-80421247/) | FJÄLLBO | `storage` | [C5](https://www.ikea.com/gb/en/cat/complete-wall-shelves-20660/?sort=MOST_POPULAR) | done, 1 item <!-- fjallbo_steel_wall_shelf_* --> |
| 11 | [Wall shelf rack](https://www.ikea.com/gb/en/p/faergsaettare-wall-shelf-green-70595785/) | FÄRGSÄTTARE | `storage` | [C7](https://www.ikea.com/gb/en/cat/complete-wall-shelves-20660/?sort=MOST_POPULAR) | done, 1 item <!-- fargsattare_shelf_rack_* --> |
| 12 | [Wall cube](https://www.ikea.com/gb/en/p/eket-wall-mounted-shelving-unit-white-s39285808/) · [s49285817](https://www.ikea.com/gb/en/p/eket-wall-mounted-shelving-unit-white-s49285817/) | EKET | `storage` | [C11](https://www.ikea.com/gb/en/cat/complete-wall-shelves-20660/?sort=MOST_POPULAR) | done, 2 items <!-- eket_wall_cube_* --> |
| 13 | [Wire wall shelf](https://www.ikea.com/gb/en/p/svenshult-wall-shelf-grey-green-90557259/) | SVENSHULT | `storage` | [C22](https://www.ikea.com/gb/en/cat/complete-wall-shelves-20660/?sort=MOST_POPULAR) | done, 1 item <!-- svenshult_wire_wall_shelf_* --> |
| 14 | [Wall display shelf](https://www.ikea.com/gb/en/p/gullhult-wall-shelf-black-pine-antique-effect-80417735/) | GULLHULT | `storage` | [C23](https://www.ikea.com/gb/en/cat/complete-wall-shelves-20660/?sort=MOST_POPULAR) | done, 1 item <!-- gullhult_display_shelf_* --> |
| 15 | [Glass display tower](https://www.ikea.com/gb/en/p/blaliden-glass-door-cabinet-black-00520519/) | BLÅLIDEN | `storage` | [C1](https://www.ikea.com/gb/en/cat/display-cabinets-10410/?sort=MOST_POPULAR) | done, 2 items <!-- blaliden_display_tower_* --> |
| 16 | [Slim glass cabinet](https://www.ikea.com/gb/en/p/baggebo-glass-door-cabinet-metal-white-80502998/) | BAGGEBO | `storage` | [C2](https://www.ikea.com/gb/en/cat/display-cabinets-10410/?sort=MOST_POPULAR) | done, 2 items <!-- baggebo_slim_glass_cabinet_* --> |
| 17 | [Metal display cabinet](https://www.ikea.com/gb/en/p/rudsta-glass-door-cabinet-anthracite-50450137/) · [60434825](https://www.ikea.com/gb/en/p/rudsta-glass-door-cabinet-anthracite-60434825/) | RUDSTA | `storage` | [C4](https://www.ikea.com/gb/en/cat/display-cabinets-10410/?sort=MOST_POPULAR) | done, 2 items <!-- rudsta_display_cabinet_* --> |
| 18 | [Tall display case](https://www.ikea.com/gb/en/p/milsbo-glass-door-cabinet-anthracite-30396448/) | MILSBO | `storage` | [C8](https://www.ikea.com/gb/en/cat/display-cabinets-10410/?sort=MOST_POPULAR) | done, 1 item <!-- milsbo_tall_display_case_* --> |
| 19 | [Glass front bookcase](https://www.ikea.com/gb/en/p/brimnes-glass-door-cabinet-black-10409871/) | BRIMNES | `storage` | [C9](https://www.ikea.com/gb/en/cat/display-cabinets-10410/?sort=MOST_POPULAR) | done, 1 item <!-- brimnes_front_bookcase_* --> |
| 20 | [Two door cupboard](https://www.ikea.com/gb/en/p/brimnes-cabinet-with-doors-glass-black-00300664/) | BRIMNES | `storage` | [C11](https://www.ikea.com/gb/en/cat/display-cabinets-10410/?sort=MOST_POPULAR) | done, 1 item <!-- brimnes_two_door_cupboard_* --> |
| 21 | [Glass display case](https://www.ikea.com/gb/en/p/fabrikoer-glass-door-cabinet-dark-grey-00242278/) | FABRIKÖR | `storage` | [C14](https://www.ikea.com/gb/en/cat/display-cabinets-10410/?sort=MOST_POPULAR) | done, 2 items <!-- fabrikor_display_case_* --> |
| 22 | [Cube shelves with four inserts](https://www.ikea.com/gb/en/p/kallax-shelving-unit-with-4-inserts-white-s59278307/) | KALLAX | `storage` | [C2](https://www.ikea.com/gb/en/cat/sideboards-buffets-10412/?sort=MOST_POPULAR) | done, 2 items <!-- kallax_with_four_inserts_* --> |
| 23 | [Double door cube cabinet](https://www.ikea.com/gb/en/p/eket-cabinet-w-2-doors-and-1-shelf-brown-walnut-effect-20574587/) | EKET | `storage` | [C1](https://www.ikea.com/gb/en/cat/cabinets-10409/?sort=MOST_POPULAR) | done, 1 item <!-- eket_door_cube_cabinet_* --> |
| 24 | [Pine cabinet, 50 cm deep](https://www.ikea.com/gb/en/p/ivar-cabinet-pine-70033766/) | IVAR | `storage` | [C6](https://www.ikea.com/gb/en/cat/cabinets-10409/?sort=MOST_POPULAR) | done, 1 item <!-- ivar_pine_cabinet_* --> |
| 25 | [Twin drawer cube](https://www.ikea.com/gb/en/p/eket-cabinet-with-2-drawers-white-30428915/) | EKET | `storage` | [C14](https://www.ikea.com/gb/en/cat/cabinets-10409/?sort=MOST_POPULAR) | done, 1 item <!-- eket_twin_drawer_cube_* --> |

### Batch N4 – Bedroom

| # | Model | IKEA name | Group | UK list | Status |
| --- | --- | --- | --- | --- | --- |
| 1 | [Narrow bedside table](https://www.ikea.com/gb/en/p/fagelfjaellet-bedside-table-off-white-60598609/) | FÅGELFJÄLLET | `bed` | [C4](https://www.ikea.com/gb/en/cat/bedside-tables-20656/?sort=MOST_POPULAR) | done, 2 items <!-- fagelfjallet_bedside_table_* --> |
| 2 | [Bedside cabinet](https://www.ikea.com/gb/en/p/gullaberg-bedside-table-with-1-drawer-with-shelf-white-20561740/) · [20561764](https://www.ikea.com/gb/en/p/gullaberg-bedside-table-with-1-drawer-with-door-white-20561764/) | GULLABERG | `bed` | [C6](https://www.ikea.com/gb/en/cat/bedside-tables-20656/?sort=MOST_POPULAR) | done, 2 items <!-- gullaberg_bedside_cabinet_* --> |
| 3 | [Bedside table](https://www.ikea.com/gb/en/p/radmansoe-bedside-table-brown-walnut-effect-80593597/) | RÅDMANSÖ | `bed` | [C8](https://www.ikea.com/gb/en/cat/bedside-tables-20656/?sort=MOST_POPULAR) | done, 1 item <!-- radmanso_bedside_table_* --> |
| 4 | [Bedside drawer table](https://www.ikea.com/gb/en/p/brimnes-bedside-table-white-10234942/) | BRIMNES | `bed` | [C9](https://www.ikea.com/gb/en/cat/bedside-tables-20656/?sort=MOST_POPULAR) | done, 1 item <!-- brimnes_drawer_table_* --> |
| 5 | [Metal bedside table](https://www.ikea.com/gb/en/p/knarrevik-bedside-table-black-00576318/) · [20569977](https://www.ikea.com/gb/en/p/knarrevik-bedside-table-black-20569977/) | KNARREVIK | `bed` | [C10](https://www.ikea.com/gb/en/cat/bedside-tables-20656/?sort=MOST_POPULAR) | done, 2 items <!-- knarrevik_bedside_table_* --> |
| 6 | [Bedside table](https://www.ikea.com/gb/en/p/tonstad-bedside-table-oak-veneer-80489322/) | TONSTAD | `bed` | [C16](https://www.ikea.com/gb/en/cat/bedside-tables-20656/?sort=MOST_POPULAR) | done, 1 item <!-- tonstad_bedside_table_* --> |
| 7 | [Bedside cabinet](https://www.ikea.com/gb/en/p/hauga-bedside-table-white-00488963/) | HAUGA | `bed` | [C18](https://www.ikea.com/gb/en/cat/bedside-tables-20656/?sort=MOST_POPULAR) | done, 1 item <!-- hauga_bedside_cabinet_* --> |
| 8 | [Bedside drawer table](https://www.ikea.com/gb/en/p/vikhammer-bedside-table-black-20388972/) | VIKHAMMER | `bed` | [C21](https://www.ikea.com/gb/en/cat/bedside-tables-20656/?sort=MOST_POPULAR) | done, 1 item <!-- vikhammer_drawer_table_* --> |
| 9 | [Four drawer chest](https://www.ikea.com/gb/en/p/lastare-chest-of-4-drawers-white-60599350/) · [20599352](https://www.ikea.com/gb/en/p/lastare-chest-of-4-drawers-white-20599352/) [40599351](https://www.ikea.com/gb/en/p/lastare-chest-of-4-drawers-white-40599351/) | LASTARE | `storage` | [C13](https://www.ikea.com/gb/en/cat/chest-of-drawers-10451/?sort=MOST_POPULAR) | done, 3 items <!-- lastare_four_drawer_chest_* --> |
| 10 | [Tall four drawer chest](https://www.ikea.com/gb/en/p/brimnes-chest-of-4-drawers-white-frosted-glass-90392046/) | BRIMNES | `storage` | [C14](https://www.ikea.com/gb/en/cat/chest-of-drawers-10451/?sort=MOST_POPULAR) | done, 1 item <!-- brimnes_four_drawer_chest_* --> |
| 11 | [Wide six drawer chest](https://www.ikea.com/gb/en/p/radmansoe-chest-of-6-drawers-brown-walnut-effect-90593605/) | RÅDMANSÖ | `storage` | [C21](https://www.ikea.com/gb/en/cat/chest-of-drawers-10451/?sort=MOST_POPULAR) | done, 1 item <!-- radmanso_six_drawer_chest_* --> |
| 12 | [Pine three drawer chest](https://www.ikea.com/gb/en/p/rast-chest-of-3-drawers-pine-20609860/) | RAST | `storage` | [C22](https://www.ikea.com/gb/en/cat/chest-of-drawers-10451/?sort=MOST_POPULAR) | done, 1 item <!-- rast_three_drawer_chest_* --> |
| 13 | [Two door wardrobe](https://www.ikea.com/gb/en/p/fagelfjaellet-wardrobe-with-2-doors-off-white-40598610/) | FÅGELFJÄLLET | `storage` | [C13](https://www.ikea.com/gb/en/cat/wardrobes-19053/?sort=MOST_POPULAR) | done, 1 item <!-- fagelfjallet_door_wardrobe_* --> |
| 14 | [Foam cot mattress](https://www.ikea.com/gb/en/p/pelleplutt-foam-mattress-for-cot-70609240/) | PELLEPLUTT | `bed` | [C9](https://www.ikea.com/gb/en/cat/beds-bm003/?sort=MOST_POPULAR) | done, 1 item <!-- pelleplutt_cot_mattress_* --> |
| 15 | [Reversible cot mattress](https://www.ikea.com/gb/en/p/krummelur-foam-mattress-for-cot-60593409/) · [00593412](https://www.ikea.com/gb/en/p/krummelur-foam-mattress-for-cot-00593412/) | KRUMMELUR | `bed` | [C14](https://www.ikea.com/gb/en/cat/beds-bm003/?sort=MOST_POPULAR) | done, 2 items <!-- krummelur_cot_mattress_* --> |
| 16 | [Padded cot mattress](https://www.ikea.com/gb/en/p/skoenast-foam-mattress-for-cot-30593590/) · [70593593](https://www.ikea.com/gb/en/p/skoenast-foam-mattress-for-cot-70593593/) | SKÖNAST | `bed` | [C20](https://www.ikea.com/gb/en/cat/beds-bm003/?sort=MOST_POPULAR) | done, 2 items <!-- skonast_cot_mattress_* --> |
| 17 | [Spring mattress](https://www.ikea.com/gb/en/p/vestmarka-sprung-mattress-medium-firm-light-blue-90451309/) · [10451313](https://www.ikea.com/gb/en/p/vestmarka-sprung-mattress-medium-firm-light-blue-10451313/) | VESTMARKA | `bed` | [C4](https://www.ikea.com/gb/en/cat/mattresses-bm002/?sort=MOST_POPULAR) | done, 2 items <!-- vestmarka_spring_mattress_* --> |
| 18 | [Junior mattress](https://www.ikea.com/gb/en/p/underlig-foam-mattress-for-junior-bed-white-50593768/) | UNDERLIG | `bed` | [C6](https://www.ikea.com/gb/en/cat/mattresses-bm002/?sort=MOST_POPULAR) | done, 1 item <!-- underlig_junior_mattress_* --> |
| 19 | [Foam mattress](https://www.ikea.com/gb/en/p/agotnes-foam-mattress-firm-light-blue-40480861/) · [00480863](https://www.ikea.com/gb/en/p/agotnes-foam-mattress-firm-light-blue-00480863/) [40480856](https://www.ikea.com/gb/en/p/agotnes-foam-mattress-firm-light-blue-40480856/) | ÅGOTNES | `bed` | [C7](https://www.ikea.com/gb/en/cat/mattresses-bm002/?sort=MOST_POPULAR) | done, 3 items <!-- agotnes_foam_mattress_* --> |
| 20 | [Pocket spring mattress](https://www.ikea.com/gb/en/p/vannareid-pocket-sprung-mattress-firm-beige-10486732/) | VANNAREID | `bed` | [C8](https://www.ikea.com/gb/en/cat/mattresses-bm002/?sort=MOST_POPULAR) | done, 1 item <!-- vannareid_spring_mattress_* --> |
| 21 | [Deep pocket spring mattress](https://www.ikea.com/gb/en/p/vagstranda-pocket-sprung-mattress-firm-light-blue-10450785/) · [70470403](https://www.ikea.com/gb/en/p/vagstranda-pocket-sprung-mattress-firm-light-blue-70470403/) [10470401](https://www.ikea.com/gb/en/p/vagstranda-pocket-sprung-mattress-firm-light-blue-10470401/) [20470405](https://www.ikea.com/gb/en/p/vagstranda-pocket-sprung-mattress-firm-light-blue-20470405/) | VÅGSTRANDA | `bed` | [C10](https://www.ikea.com/gb/en/cat/mattresses-bm002/?sort=MOST_POPULAR) | done, 4 items <!-- vagstranda_spring_mattress_* --> |
| 22 | [Foam mattress](https://www.ikea.com/gb/en/p/abygda-foam-mattress-firm-white-00481508/) · [00481513](https://www.ikea.com/gb/en/p/abygda-foam-mattress-firm-white-00481513/) [40481511](https://www.ikea.com/gb/en/p/abygda-foam-mattress-firm-white-40481511/) [90481491](https://www.ikea.com/gb/en/p/abygda-foam-mattress-firm-white-90481491/) | ÅBYGDA | `bed` | [C11](https://www.ikea.com/gb/en/cat/mattresses-bm002/?sort=MOST_POPULAR) | done, 4 items <!-- abygda_foam_mattress_* --> |
| 23 | [Coil spring mattress](https://www.ikea.com/gb/en/p/vadsoe-sprung-mattress-firm-light-blue-20451336/) · [80451244](https://www.ikea.com/gb/en/p/vadsoe-sprung-mattress-firm-light-blue-80451244/) | VADSÖ | `bed` | [C15](https://www.ikea.com/gb/en/cat/mattresses-bm002/?sort=MOST_POPULAR) | done, 2 items <!-- vadso_coil_spring_mattress_* --> |
| 24 | [Foam mattress](https://www.ikea.com/gb/en/p/akrehamn-foam-mattress-firm-white-60481690/) · [80481694](https://www.ikea.com/gb/en/p/akrehamn-foam-mattress-firm-white-80481694/) [20481692](https://www.ikea.com/gb/en/p/akrehamn-foam-mattress-firm-white-20481692/) | ÅKREHAMN | `bed` | [C16](https://www.ikea.com/gb/en/cat/mattresses-bm002/?sort=MOST_POPULAR) | done, 3 items <!-- akrehamn_foam_mattress_* --> |
| 25 | [Pocket spring cot mattress](https://www.ikea.com/gb/en/p/jaettetroett-pocket-spring-mattress-for-cot-white-30593401/) | JÄTTETRÖTT | `bed` | [C23](https://www.ikea.com/gb/en/cat/mattresses-bm002/?sort=MOST_POPULAR) | done, 1 item <!-- jattetrott_cot_mattress_* --> |

### Batch N5 – Hall, bathroom and garden

| # | Model | IKEA name | Group | UK list | Status |
| --- | --- | --- | --- | --- | --- |
| 1 | [Acacia bench](https://www.ikea.com/gb/en/p/skogsta-bench-acacia-30297957/) | SKOGSTA | `seating` | B174 | done, 1 item <!-- skogsta_acacia_bench_* --> |
| 2 | [Modular garden seat](https://www.ikea.com/gb/en/p/naemmaroe-seat-sec-for-modular-sofa-outdoor-light-brown-stained-10510299/) | NÄMMARÖ | `outdoor` | B189 | done, 1 item <!-- nammaro_garden_seat_* --> |
| 3 | [Outdoor island](https://www.ikea.com/gb/en/p/grillskaer-kitchen-island-shelf-unit-black-stainless-steel-outdoor-50471446/) | GRILLSKÄR | `outdoor` | B213 | done, 1 item <!-- grillskar_outdoor_island_* --> |
| 4 | [Folding clothes airer](https://www.ikea.com/gb/en/p/frost-drying-rack-in-outdoor-white-40244831/) | FROST | `household` | B227 | done, 1 item <!-- frost_clothes_airer_* --> |
| 5 | [Garden table](https://www.ikea.com/gb/en/p/naemmaroe-table-outdoor-light-brown-stained-20510307/) · [00510308](https://www.ikea.com/gb/en/p/naemmaroe-table-outdoor-light-brown-stained-00510308/) [50586701](https://www.ikea.com/gb/en/p/naemmaroe-table-outdoor-light-brown-stained-50586701/) | NÄMMARÖ | `outdoor` | B231 | done, 3 items <!-- nammaro_garden_table_* --> |
| 6 | [Garden screen](https://www.ikea.com/gb/en/p/naemmaroe-privacy-screen-light-brown-stained-indoor-outdoor-20532743/) | NÄMMARÖ | `outdoor` | B279 | done, 1 item <!-- nammaro_garden_screen_* --> |
| 7 | [Stackable shoe rack](https://www.ikea.com/gb/en/p/grejig-shoe-rack-grey-20620061/) | GREJIG | `storage` | [C2](https://www.ikea.com/gb/en/cat/shoe-racks-stands-10454/?sort=MOST_POPULAR) | done, 1 item <!-- grejig_stackable_shoe_rack_* --> |
| 8 | [Shoe shelf](https://www.ikea.com/gb/en/p/vasskaer-shoe-rack-bamboo-80624645/) | VASSKÄR | `storage` | [C3](https://www.ikea.com/gb/en/cat/shoe-racks-stands-10454/?sort=MOST_POPULAR) | done, 1 item <!-- vasskar_shoe_shelf_* --> |
| 9 | [Tiered shoe rack](https://www.ikea.com/gb/en/p/aelganaes-shoe-rack-black-20585883/) | ÄLGANÄS | `storage` | [C8](https://www.ikea.com/gb/en/cat/shoe-racks-stands-10454/?sort=MOST_POPULAR) | done, 1 item <!-- alganas_tiered_shoe_rack_* --> |
| 10 | [Shoe rack](https://www.ikea.com/gb/en/p/tjusig-shoe-rack-black-10152639/) | TJUSIG | `storage` | [C11](https://www.ikea.com/gb/en/cat/shoe-racks-stands-10454/?sort=MOST_POPULAR) | done, 1 item <!-- tjusig_shoe_rack_* --> |
| 11 | [Adjustable garment rail](https://www.ikea.com/gb/en/p/rigga-clothes-rack-white-50231630/) | RIGGA | `storage` | [C2](https://www.ikea.com/gb/en/cat/coat-racks-stands-10455/?sort=MOST_POPULAR) | done, 2 items <!-- rigga_garment_rail_* --> |
| 12 | [Coat tree](https://www.ikea.com/gb/en/p/nipasen-hat-and-coat-stand-black-50586150/) | NIPÅSEN | `storage` | [C7](https://www.ikea.com/gb/en/cat/coat-racks-stands-10455/?sort=MOST_POPULAR) | done, 1 item <!-- nipasen_coat_tree_* --> |
| 13 | [Clothes and shoe rack](https://www.ikea.com/gb/en/p/grafjaellet-clothes-rack-with-shoe-storage-anthracite-00570222/) | GRÅFJÄLLET | `storage` | [C8](https://www.ikea.com/gb/en/cat/coat-racks-stands-10455/?sort=MOST_POPULAR) | done, 1 item <!-- grafjallet_and_shoe_rack_* --> |
| 14 | [Shoe storage bench](https://www.ikea.com/gb/en/p/kallsoe-bench-with-shoe-storage-grey-20599328/) | KALLSÖ | `seating` | [C4](https://www.ikea.com/gb/en/cat/hallway-benches-59246/?sort=MOST_POPULAR) | done, 1 item <!-- kallso_shoe_storage_bench_* --> |
| 15 | [Storage bench](https://www.ikea.com/gb/en/p/perjohan-bench-with-storage-pine-60485339/) | PERJOHAN | `seating` | [C6](https://www.ikea.com/gb/en/cat/hallway-benches-59246/?sort=MOST_POPULAR) | done, 1 item <!-- perjohan_storage_bench_* --> |
| 16 | [Shoe bench](https://www.ikea.com/gb/en/p/nipasen-bench-with-shoe-storage-black-20586142/) | NIPÅSEN | `seating` | [C10](https://www.ikea.com/gb/en/cat/hallway-benches-59246/?sort=MOST_POPULAR) | done, 1 item <!-- nipasen_shoe_bench_* --> |
| 17 | [Wire basket unit](https://www.ikea.com/gb/en/p/jonaxel-storage-combination-white-s99297144/) · [s89297130](https://www.ikea.com/gb/en/p/jonaxel-storage-combination-white-s89297130/) [s09297488](https://www.ikea.com/gb/en/p/jonaxel-storage-combination-white-s09297488/) | JONAXEL | `storage` | [C4](https://www.ikea.com/gb/en/cat/bathroom-tall-cabinets-shelving-units-20804/?sort=MOST_POPULAR) | done, 3 items <!-- jonaxel_wire_basket_unit_* --> |
| 18 | [Tall bathroom cupboard](https://www.ikea.com/gb/en/p/enhet-high-cabinet-with-door-white-10623036/) | ENHET | `bath` | [C10](https://www.ikea.com/gb/en/cat/bathroom-tall-cabinets-shelving-units-20804/?sort=MOST_POPULAR) | done, 2 items <!-- enhet_bathroom_cupboard_* --> |
| 19 | [Bathroom shelves](https://www.ikea.com/gb/en/p/stegesund-shelf-unit-light-bamboo-20632021/) · [50632010](https://www.ikea.com/gb/en/p/stegesund-shelf-unit-light-bamboo-50632010/) | STEGESUND | `bath` | [C14](https://www.ikea.com/gb/en/cat/bathroom-tall-cabinets-shelving-units-20804/?sort=MOST_POPULAR) | done, 2 items <!-- stegesund_bathroom_shelves_* --> |
| 20 | [Metal bathroom shelves](https://www.ikea.com/gb/en/p/froesjoen-shelving-unit-black-30574902/) · [70574900](https://www.ikea.com/gb/en/p/froesjoen-shelving-unit-black-70574900/) | FRÖSJÖN | `bath` | [C15](https://www.ikea.com/gb/en/cat/bathroom-tall-cabinets-shelving-units-20804/?sort=MOST_POPULAR) | done, 2 items <!-- frosjon_bathroom_shelves_* --> |
| 21 | [Shower basket](https://www.ikea.com/gb/en/p/tisken-basket-with-suction-cup-white-40381253/) | TISKEN | `bath` | [C2](https://www.ikea.com/gb/en/cat/bathroom-accessories-10555/?sort=MOST_POPULAR) | done, 1 item <!-- tisken_shower_basket_* --> |
| 22 | [Toilet brush stand](https://www.ikea.com/gb/en/p/enudden-toilet-brush-white-30197260/) | ENUDDEN | `bath` | [C3](https://www.ikea.com/gb/en/cat/bathroom-accessories-10555/?sort=MOST_POPULAR) | done, 1 item <!-- enudden_toilet_brush_stand_* --> |
| 23 | [Lidded waste bin](https://www.ikea.com/gb/en/p/hoelass-bin-with-lid-black-00520500/) | HÖLASS | `bath` | [C4](https://www.ikea.com/gb/en/cat/bathroom-accessories-10555/?sort=MOST_POPULAR) | done, 1 item <!-- holass_lidded_waste_bin_* --> |
| 24 | [Pedal bin](https://www.ikea.com/gb/en/p/ekoln-waste-bin-beige-10623475/) | EKOLN | `bath` | [C9](https://www.ikea.com/gb/en/cat/bathroom-accessories-10555/?sort=MOST_POPULAR) | done, 1 item <!-- ekoln_pedal_bin_* --> |
| 25 | [Laundry basket](https://www.ikea.com/gb/en/p/slibb-laundry-basket-white-70612723/) | SLIBB | `household` | [C5](https://www.ikea.com/gb/en/cat/laundry-baskets-20601/?sort=MOST_POPULAR) | done, 1 item <!-- slibb_laundry_basket_* --> |

### Batch N6 – Kitchen and dining

| # | Model | IKEA name | Group | UK list | Status |
| --- | --- | --- | --- | --- | --- |
| 1 | [Three tier trolley](https://www.ikea.com/gb/en/p/nissafors-trolley-beige-40585801/) · [40602985](https://www.ikea.com/gb/en/p/nissafors-trolley-white-40602985/) | NISSAFORS | `storage` | [C6](https://www.ikea.com/gb/en/cat/trolleys-fu005/?sort=MOST_POPULAR) | done, 2 items <!-- nissafors_tier_trolley_* --> |
| 2 | [Butcher block trolley](https://www.ikea.com/gb/en/p/bekvaem-kitchen-trolley-beech-70240351/) | BEKVÄM | `kitchen` | [C11](https://www.ikea.com/gb/en/cat/trolleys-fu005/?sort=MOST_POPULAR) | done, 1 item <!-- bekvam_block_trolley_* --> |
| 3 | [Slim trolley](https://www.ikea.com/gb/en/p/hornavan-trolley-white-70243873/) | HORNAVAN | `bath` | [C12](https://www.ikea.com/gb/en/cat/trolleys-fu005/?sort=MOST_POPULAR) | done, 1 item <!-- hornavan_slim_trolley_* --> |
| 4 | [Activity trolley](https://www.ikea.com/gb/en/p/oevning-trolley-white-grey-green-00517003/) | ÖVNING | `kids` | [C13](https://www.ikea.com/gb/en/cat/trolleys-fu005/?sort=MOST_POPULAR) | done, 1 item <!-- ovning_activity_trolley_* --> |
| 5 | [Serving trolley](https://www.ikea.com/gb/en/p/roenninge-trolley-birch-50507488/) | RÖNNINGE | `kitchen` | [C24](https://www.ikea.com/gb/en/cat/kitchen-islands-trolleys-10471/?sort=MOST_POPULAR) | done, 1 item <!-- ronninge_serving_trolley_* --> |
| 6 | [Child step stool](https://www.ikea.com/gb/en/p/trogen-childrens-step-stool-yellow-80371520/) | TROGEN | `kids` | [C2](https://www.ikea.com/gb/en/cat/step-stools-step-ladders-20611/?sort=MOST_POPULAR) | done, 1 item <!-- trogen_child_step_stool_* --> |
| 7 | [Four-way step stool](https://www.ikea.com/gb/en/p/haddarp-step-stool-4-way-orange-20600708/) | HADDARP | `household` | [C5](https://www.ikea.com/gb/en/cat/step-stools-step-ladders-20611/?sort=MOST_POPULAR) | done, 1 item <!-- haddarp_four_way_stool_* --> |
| 8 | [Extending dining table](https://www.ikea.com/gb/en/p/alhult-extendable-table-black-brown-20600789/) · [50600783](https://www.ikea.com/gb/en/p/alhult-extendable-table-black-brown-50600783/) | ÅLHULT | `table` | [C5](https://www.ikea.com/gb/en/cat/dining-tables-21825/?sort=MOST_POPULAR) | done, 4 items <!-- alhult_extending_table_* --> |
| 9 | [Extendable dining table](https://www.ikea.com/gb/en/p/vihals-extendable-table-white-20589777/) | VIHALS | `table` | [C8](https://www.ikea.com/gb/en/cat/dining-tables-21825/?sort=MOST_POPULAR) | done, 2 items <!-- vihals_dining_table_* --> |
| 10 | [Dining table](https://www.ikea.com/gb/en/p/alhult-table-beige-brown-00597919/) | ÅLHULT | `table` | [C9](https://www.ikea.com/gb/en/cat/dining-tables-21825/?sort=MOST_POPULAR) | done, 1 item <!-- alhult_dining_table_* --> |
| 11 | [Drop leaf table](https://www.ikea.com/gb/en/p/hauga-drop-leaf-table-white-birch-veneer-20586000/) | HAUGA | `table` | [C10](https://www.ikea.com/gb/en/cat/dining-tables-21825/?sort=MOST_POPULAR) | done, 3 items <!-- hauga_drop_leaf_table_* --> |
| 12 | [Chair pad](https://www.ikea.com/gb/en/p/justina-chair-pad-grey-30175003/) | JUSTINA | `cushion` | [C2](https://www.ikea.com/gb/en/cat/dining-chairs-25219/?sort=MOST_POPULAR) | done, 1 item <!-- justina_chair_pad_* --> |
| 13 | [Dining chair](https://www.ikea.com/gb/en/p/sandsberg-chair-white-10605424/) | SANDSBERG | `seating` | [C3](https://www.ikea.com/gb/en/cat/dining-chairs-25219/?sort=MOST_POPULAR) | done, 1 item <!-- sandsberg_dining_chair_* --> |
| 14 | [Padded dining chair](https://www.ikea.com/gb/en/p/tonstad-chair-oak-effect-fridtuna-light-beige-80594035/) | TONSTAD | `seating` | [C7](https://www.ikea.com/gb/en/cat/dining-chairs-25219/?sort=MOST_POPULAR) | done, 1 item <!-- tonstad_dining_chair_* --> |
| 15 | [Wooden dining chair](https://www.ikea.com/gb/en/p/hauga-chair-white-10576718/) | HAUGA | `seating` | [C8](https://www.ikea.com/gb/en/cat/dining-chairs-25219/?sort=MOST_POPULAR) | done, 1 item <!-- hauga_wooden_dining_chair_* --> |
| 16 | [Dining chair](https://www.ikea.com/gb/en/p/stein-chair-transparent-50403669/) | STEIN | `seating` | [C9](https://www.ikea.com/gb/en/cat/dining-chairs-25219/?sort=MOST_POPULAR) | done, 1 item <!-- stein_dining_chair_* --> |
| 17 | [Slatted dining chair](https://www.ikea.com/gb/en/p/pinntorp-chair-white-stained-pine-90635177/) | PINNTORP | `seating` | [C10](https://www.ikea.com/gb/en/cat/dining-chairs-25219/?sort=MOST_POPULAR) | done, 1 item <!-- pinntorp_dining_chair_* --> |
| 18 | [Counter chair](https://www.ikea.com/gb/en/p/stig-bar-stool-with-backrest-counter-height-black-black-30498418/) | STIG | `seating` | [C1](https://www.ikea.com/gb/en/cat/bar-stools-chairs-20864/?sort=MOST_POPULAR) | done, 1 item <!-- stig_counter_chair_* --> |
| 19 | [Wooden counter chair](https://www.ikea.com/gb/en/p/skogsta-bar-stool-with-backrest-counter-height-acacia-50620677/) | SKOGSTA | `seating` | [C3](https://www.ikea.com/gb/en/cat/bar-stools-chairs-20864/?sort=MOST_POPULAR) | done, 1 item <!-- skogsta_counter_chair_* --> |
| 20 | [Counter chair](https://www.ikea.com/gb/en/p/rosentorp-bar-stool-with-backrest-counter-height-white-50618194/) | ROSENTORP | `seating` | [C4](https://www.ikea.com/gb/en/cat/bar-stools-chairs-20864/?sort=MOST_POPULAR) | done, 1 item <!-- rosentorp_counter_chair_* --> |
| 21 | [Adjustable bar stool](https://www.ikea.com/gb/en/p/dalfred-bar-stool-black-60155602/) | DALFRED | `seating` | [C9](https://www.ikea.com/gb/en/cat/bar-stools-chairs-20864/?sort=MOST_POPULAR) | done, 2 items <!-- dalfred_bar_stool_* --> |
| 22 | [Laminate worktop](https://www.ikea.com/gb/en/p/ekbacken-worktop-brown-walnut-effect-laminate-90442980/) · [10442984](https://www.ikea.com/gb/en/p/ekbacken-worktop-brown-walnut-effect-laminate-10442984/) | EKBACKEN | `kitchen` | [C2](https://www.ikea.com/gb/en/cat/kitchen-worktops-24264/?sort=MOST_POPULAR) | done, 2 items <!-- ekbacken_laminate_worktop_* --> |
| 23 | [Slim worktop](https://www.ikea.com/gb/en/p/moeckleryd-worktop-white-laminate-60582180/) | MÖCKLERYD | `kitchen` | [C4](https://www.ikea.com/gb/en/cat/kitchen-worktops-24264/?sort=MOST_POPULAR) | done, 1 item <!-- mockleryd_slim_worktop_* --> |
| 24 | [Kitchen worktop](https://www.ikea.com/gb/en/p/jaerstorp-worktop-white-laminate-10589650/) · [50589653](https://www.ikea.com/gb/en/p/jaerstorp-worktop-white-laminate-50589653/) | JÄRSTORP | `kitchen` | [C8](https://www.ikea.com/gb/en/cat/kitchen-worktops-24264/?sort=MOST_POPULAR) | done, 2 items <!-- jarstorp_kitchen_worktop_* --> |
| 25 | [Veneered worktop](https://www.ikea.com/gb/en/p/pinnarp-worktop-ash-veneer-00372298/) · [00372302](https://www.ikea.com/gb/en/p/pinnarp-worktop-ash-veneer-00372302/) | PINNARP | `kitchen` | [C24](https://www.ikea.com/gb/en/cat/kitchen-worktops-24264/?sort=MOST_POPULAR) | done, 2 items <!-- pinnarp_veneered_worktop_* --> |

### Batch N7 – Living room

| # | Model | IKEA name | Group | UK list | Status |
| --- | --- | --- | --- | --- | --- |
| 1 | [Sideboard](https://www.ikea.com/gb/en/p/hemnes-sideboard-white-stain-light-brown-70476259/) | HEMNES | `storage` | [C3](https://www.ikea.com/gb/en/cat/sideboards-buffets-10412/?sort=MOST_POPULAR) | done, 1 item <!-- hemnes_sideboard_* --> |
| 2 | [Sideboard](https://www.ikea.com/gb/en/p/skruvby-sideboard-black-blue-70568720/) | SKRUVBY | `storage` | [C6](https://www.ikea.com/gb/en/cat/sideboards-buffets-10412/?sort=MOST_POPULAR) | done, 1 item <!-- skruvby_sideboard_* --> |
| 3 | [Cube TV bench](https://www.ikea.com/gb/en/p/kallax-tv-bench-white-70562087/) | KALLAX | `media` | [C1](https://www.ikea.com/gb/en/cat/tv-benches-10810/?sort=MOST_POPULAR) | done, 1 item <!-- kallax_cube_tv_bench_* --> |
| 4 | [Raised cube TV bench](https://www.ikea.com/gb/en/p/kallax-tv-bench-with-underframe-white-s99552177/) | KALLAX | `media` | [C8](https://www.ikea.com/gb/en/cat/tv-benches-10810/?sort=MOST_POPULAR) | done, 1 item <!-- kallax_raised_tv_bench_* --> |
| 5 | [Metal TV bench](https://www.ikea.com/gb/en/p/fjaellbo-tv-bench-black-90339290/) · [90501309](https://www.ikea.com/gb/en/p/fjaellbo-tv-bench-black-90501309/) [40579032](https://www.ikea.com/gb/en/p/fjaellbo-tv-bench-black-40579032/) | FJÄLLBO | `media` | [C15](https://www.ikea.com/gb/en/cat/tv-benches-10810/?sort=MOST_POPULAR) | done, 3 items <!-- fjallbo_metal_tv_bench_* --> |
| 6 | [TV drawer unit](https://www.ikea.com/gb/en/p/brimnes-tv-bench-black-70409873/) · [50337698](https://www.ikea.com/gb/en/p/brimnes-tv-bench-black-50337698/) | BRIMNES | `media` | [C18](https://www.ikea.com/gb/en/cat/tv-benches-10810/?sort=MOST_POPULAR) | done, 2 items <!-- brimnes_tv_drawer_unit_* --> |
| 7 | [Convertible side table](https://www.ikea.com/gb/en/p/olseroed-side-table-anthracite-birch-effect-dark-yellow-20525356/) | OLSERÖD | `table` | [C5](https://www.ikea.com/gb/en/cat/coffee-tables-10716/?sort=MOST_POPULAR) | done, 1 item <!-- olserod_side_table_* --> |
| 8 | [Coffee table](https://www.ikea.com/gb/en/p/aemmaryd-coffee-table-white-00609125/) | ÄMMARYD | `table` | [C9](https://www.ikea.com/gb/en/cat/coffee-tables-10716/?sort=MOST_POPULAR) | done, 1 item <!-- ammaryd_coffee_table_* --> |
| 9 | [Round coffee table](https://www.ikea.com/gb/en/p/torsjoe-coffee-table-gold-effect-glass-50590406/) | TORSJÖ | `table` | [C11](https://www.ikea.com/gb/en/cat/coffee-tables-10716/?sort=MOST_POPULAR) | done, 1 item <!-- torsjo_round_coffee_table_* --> |
| 10 | [Open side table](https://www.ikea.com/gb/en/p/holmerud-side-table-oak-effect-40541421/) | HOLMERUD | `table` | [C5](https://www.ikea.com/gb/en/cat/side-tables-10717/?sort=MOST_POPULAR) | done, 1 item <!-- holmerud_open_side_table_* --> |
| 11 | [Round side table](https://www.ikea.com/gb/en/p/torsjoe-side-table-gold-effect-glass-60590415/) | TORSJÖ | `table` | [C14](https://www.ikea.com/gb/en/cat/side-tables-10717/?sort=MOST_POPULAR) | done, 1 item <!-- torsjo_round_side_table_* --> |
| 12 | [Tufted sofa](https://www.ikea.com/gb/en/p/landskrona-3-seat-sofa-gunnared-dark-grey-wood-s19270313/) · [s09270281](https://www.ikea.com/gb/en/p/landskrona-2-seat-sofa-gunnared-dark-grey-wood-s09270281/) | LANDSKRONA | `sofa` | [C6](https://www.ikea.com/gb/en/cat/sofas-fu003/?sort=MOST_POPULAR) | done, 2 items <!-- landskrona_tufted_sofa_* --> |
| 13 | [Compact sofa](https://www.ikea.com/gb/en/p/saltmyran-2-seat-sofa-oereryd-blue-70618536/) · [90618521](https://www.ikea.com/gb/en/p/saltmyran-3-seat-sofa-oereryd-blue-90618521/) | SALTMYRAN | `sofa` | [C8](https://www.ikea.com/gb/en/cat/sofas-fu003/?sort=MOST_POPULAR) | done, 2 items <!-- saltmyran_compact_sofa_* --> |
| 14 | [Low arm sofa](https://www.ikea.com/gb/en/p/gullvalla-3-seat-sofa-silkeryd-grey-green-60618513/) · [80618507](https://www.ikea.com/gb/en/p/gullvalla-2-seat-sofa-silkeryd-dark-grey-beige-80618507/) | GULLVALLA | `sofa` | [C9](https://www.ikea.com/gb/en/cat/sofas-fu003/?sort=MOST_POPULAR) | done, 2 items <!-- gullvalla_low_arm_sofa_* --> |
| 15 | [Skirted sofa](https://www.ikea.com/gb/en/p/hyltarp-2-seat-sofa-gransel-natural-s19489613/) · [s09489637](https://www.ikea.com/gb/en/p/hyltarp-3-seat-sofa-gransel-natural-s09489637/) | HYLTARP | `sofa` | [C11](https://www.ikea.com/gb/en/cat/sofas-fu003/?sort=MOST_POPULAR) | done, 2 items <!-- hyltarp_skirted_sofa_* --> |
| 16 | [Wide sofa](https://www.ikea.com/gb/en/p/valnaes-2-seat-sofa-knaebaeck-light-beige-s69615322/) | VALNÄS | `sofa` | [C21](https://www.ikea.com/gb/en/cat/sofas-fu003/?sort=MOST_POPULAR) | done, 1 item <!-- valnas_wide_sofa_* --> |
| 17 | [Swivel lounge chair](https://www.ikea.com/gb/en/p/dyvlinge-swivel-easy-chair-kelinge-orange-60581920/) | DYVLINGE | `seating` | [C3](https://www.ikea.com/gb/en/cat/armchairs-fu006/?sort=MOST_POPULAR) | done, 1 item <!-- dyvlinge_lounge_chair_* --> |
| 18 | [Storage footstool](https://www.ikea.com/gb/en/p/kivik-footstool-with-storage-tibbleby-beige-grey-s39440499/) | KIVIK | `seating` | [C1](https://www.ikea.com/gb/en/cat/ottomans-footstools-pouffes-20926/?sort=MOST_POPULAR) | done, 1 item <!-- kivik_storage_footstool_* --> |
| 19 | [Hexagonal storage stool](https://www.ikea.com/gb/en/p/kjuge-pouffe-with-storage-knisa-dark-grey-50531902/) | KJUGE | `seating` | [C2](https://www.ikea.com/gb/en/cat/ottomans-footstools-pouffes-20926/?sort=MOST_POPULAR) | done, 1 item <!-- kjuge_round_storage_stool_* --> |
| 20 | [Storage footstool](https://www.ikea.com/gb/en/p/strandmon-footstool-with-storage-nordvalla-dark-grey-70621355/) | STRANDMON | `seating` | [C4](https://www.ikea.com/gb/en/cat/ottomans-footstools-pouffes-20926/?sort=MOST_POPULAR) | done, 1 item <!-- strandmon_footstool_* --> |
| 21 | [Woven floor stool](https://www.ikea.com/gb/en/p/alseda-stool-banana-fibre-20033919/) | ALSEDA | `seating` | [C5](https://www.ikea.com/gb/en/cat/ottomans-footstools-pouffes-20926/?sort=MOST_POPULAR) | done, 1 item <!-- alseda_woven_floor_stool_* --> |
| 22 | [Padded footstool](https://www.ikea.com/gb/en/p/glostad-footstool-knisa-dark-grey-80595935/) | GLOSTAD | `seating` | [C6](https://www.ikea.com/gb/en/cat/ottomans-footstools-pouffes-20926/?sort=MOST_POPULAR) | done, 1 item <!-- glostad_padded_footstool_* --> |
| 23 | [Rattan storage stool](https://www.ikea.com/gb/en/p/tolkning-pouffe-with-storage-handmade-rattan-90512666/) | TOLKNING | `seating` | [C7](https://www.ikea.com/gb/en/cat/ottomans-footstools-pouffes-20926/?sort=MOST_POPULAR) | done, 1 item <!-- tolkning_storage_stool_* --> |
| 24 | [Round pouffe](https://www.ikea.com/gb/en/p/lillesaeter-pouffe-axvall-off-white-80619069/) | LILLESÄTER | `seating` | [C8](https://www.ikea.com/gb/en/cat/ottomans-footstools-pouffes-20926/?sort=MOST_POPULAR) | done, 1 item <!-- lillesater_round_pouffe_* --> |
| 25 | [Adjustable laptop table](https://www.ikea.com/gb/en/p/bollsidan-laptop-stand-white-30574370/) | BOLLSIDAN | `office` | [C14](https://www.ikea.com/gb/en/cat/bedside-tables-20656/?sort=MOST_POPULAR) | done, 2 items <!-- bollsidan_laptop_table_* --> |

### Batch N8 – Office, children, garden and finishing touches

| # | Model | IKEA name | Group | UK list | Status |
| --- | --- | --- | --- | --- | --- |
| 1 | [Woven doormat](https://www.ikea.com/gb/en/p/lohals-door-mat-indoor-natural-00556160/) | LOHALS | `deco` | B95 | done, 1 item <!-- lohals_woven_doormat_* --> |
| 2 | [Cube range desk](https://www.ikea.com/gb/en/p/kallax-desk-white-30582445/) | KALLAX | `office` | [C4](https://www.ikea.com/gb/en/cat/desks-computer-desks-20649/?sort=MOST_POPULAR) | done, 1 item <!-- kallax_cube_range_desk_* --> |
| 3 | [Compact desk](https://www.ikea.com/gb/en/p/torald-desk-white-90493955/) | TORALD | `office` | [C13](https://www.ikea.com/gb/en/cat/desks-computer-desks-20649/?sort=MOST_POPULAR) | done, 1 item <!-- torald_compact_desk_* --> |
| 4 | [Padded desk chair](https://www.ikea.com/gb/en/p/alefjaell-office-chair-grann-golden-brown-00419984/) | ALEFJÄLL | `office` | [C6](https://www.ikea.com/gb/en/cat/office-chairs-20654/?sort=MOST_POPULAR) | done, 1 item <!-- alefjall_padded_desk_chair_* --> |
| 5 | [Mesh office chair](https://www.ikea.com/gb/en/p/jaervfjaellet-office-chair-with-armrests-glose-black-20510642/) | JÄRVFJÄLLET | `office` | [C7](https://www.ikea.com/gb/en/cat/office-chairs-20654/?sort=MOST_POPULAR) | done, 1 item <!-- jarvfjallet_office_chair_* --> |
| 6 | [Mobile drawer unit](https://www.ikea.com/gb/en/p/friidrott-drawer-unit-on-castors-white-60609071/) | FRIIDROTT | `office` | [C4](https://www.ikea.com/gb/en/cat/home-office-storage-drawer-units-47081/?sort=MOST_POPULAR) | done, 1 item <!-- friidrott_drawer_unit_* --> |
| 7 | [Office cupboard](https://www.ikea.com/gb/en/p/alex-storage-unit-dark-grey-70588898/) | ALEX | `office` | [C5](https://www.ikea.com/gb/en/cat/home-office-storage-drawer-units-47081/?sort=MOST_POPULAR) | done, 2 items <!-- alex_office_cupboard_* --> |
| 8 | [Wire drawer tower](https://www.ikea.com/gb/en/p/lennart-drawer-unit-white-30326177/) | LENNART | `office` | [C6](https://www.ikea.com/gb/en/cat/home-office-storage-drawer-units-47081/?sort=MOST_POPULAR) | done, 1 item <!-- lennart_wire_drawer_tower_* --> |
| 9 | [Rounded play table](https://www.ikea.com/gb/en/p/mammut-childrens-table-in-outdoor-white-50365177/) | MAMMUT | `kids` | [C3](https://www.ikea.com/gb/en/cat/childrens-tables-18768/?sort=MOST_POPULAR) | dropped (already in the pack) |
| 10 | [Wooden play table](https://www.ikea.com/gb/en/p/sundvik-childrens-table-blue-20628316/) | SUNDVIK | `kids` | [C4](https://www.ikea.com/gb/en/cat/childrens-tables-18768/?sort=MOST_POPULAR) | done, 1 item <!-- sundvik_wooden_play_table_* --> |
| 11 | [Picnic table](https://www.ikea.com/gb/en/p/resoe-childrens-picnic-table-light-brown-stained-70228325/) | RESÖ | `kids` | [C10](https://www.ikea.com/gb/en/cat/childrens-tables-18768/?sort=MOST_POPULAR) | done, 1 item <!-- reso_picnic_table_* --> |
| 12 | [Toy tray](https://www.ikea.com/gb/en/p/trofast-storage-box-white-50582072/) · [40582100](https://www.ikea.com/gb/en/p/trofast-storage-box-white-40582100/) [30582087](https://www.ikea.com/gb/en/p/trofast-storage-box-white-30582087/) | TROFAST | `kids` | [C1](https://www.ikea.com/gb/en/cat/childrens-storage-organisation-18706/?sort=MOST_POPULAR) | done, 3 items <!-- trofast_toy_tray_* --> |
| 13 | [Cot](https://www.ikea.com/gb/en/p/smagoera-cot-white-20461236/) | SMÅGÖRA | `kids` | [C3](https://www.ikea.com/gb/en/cat/cots-and-cot-beds-45781/?sort=MOST_POPULAR) | done, 1 item <!-- smagora_cot_* --> |
| 14 | [Bunk bed](https://www.ikea.com/gb/en/p/mydal-bunk-bed-frame-white-20467629/) | MYDAL | `kids` | [C8](https://www.ikea.com/gb/en/cat/kids-beds-18723/?sort=MOST_POPULAR) | done, 1 item <!-- mydal_pine_bunk_bed_* --> |
| 15 | [Folding garden table](https://www.ikea.com/gb/en/p/taernoe-table-outdoor-black-light-brown-stained-70095429/) · [00469021](https://www.ikea.com/gb/en/p/taernoe-table-outdoor-black-light-brown-stained-00469021/) | TÄRNÖ | `outdoor` | [C5](https://www.ikea.com/gb/en/cat/garden-tables-700191/?sort=MOST_POPULAR) | done, 2 items <!-- tarno_folding_garden_table_* --> |
| 16 | [Folding garden chair](https://www.ikea.com/gb/en/p/taernoe-chair-outdoor-foldable-black-light-brown-stained-90095428/) | TÄRNÖ | `outdoor` | [C4](https://www.ikea.com/gb/en/cat/garden-chairs-21964/?sort=MOST_POPULAR) | done, 1 item <!-- tarno_folding_garden_chair_* --> |
| 17 | [Tapered planter](https://www.ikea.com/gb/en/p/nypon-plant-pot-in-outdoor-grey-40395617/) · [30395627](https://www.ikea.com/gb/en/p/nypon-plant-pot-in-outdoor-grey-30395627/) [00395624](https://www.ikea.com/gb/en/p/nypon-plant-pot-in-outdoor-grey-00395624/) | NYPON | `plant` | [C4](https://www.ikea.com/gb/en/cat/outdoor-plant-pots-30436/?sort=MOST_POPULAR) | done, 3 items <!-- nypon_tapered_planter_* --> |
| 18 | [Round planter](https://www.ikea.com/gb/en/p/brokspirea-plant-pot-light-green-80586592/) · [10586595](https://www.ikea.com/gb/en/p/brokspirea-plant-pot-light-green-10586595/) [00626182](https://www.ikea.com/gb/en/p/brokspirea-plant-pot-light-green-00626182/) | BROKSPIREA | `plant` | [C1](https://www.ikea.com/gb/en/cat/indoor-plant-pots-10778/?sort=MOST_POPULAR) | done, 3 items <!-- brokspirea_round_planter_* --> |
| 19 | [Table lamp](https://www.ikea.com/gb/en/p/storsegel-table-lamp-ash-white-30573573/) | STORSEGEL | `lamp` | [C4](https://www.ikea.com/gb/en/cat/table-lamps-10732/?sort=MOST_POPULAR) | done, 1 item <!-- storsegel_table_lamp_* --> |
| 20 | [Mushroom lamp](https://www.ikea.com/gb/en/p/tokabo-table-lamp-glass-opal-white-60358015/) | TOKABO | `lamp` | [C7](https://www.ikea.com/gb/en/cat/table-lamps-10732/?sort=MOST_POPULAR) | done, 1 item <!-- tokabo_mushroom_lamp_* --> |
| 21 | [Pleated floor lamp](https://www.ikea.com/gb/en/p/arstid-floor-lamp-brass-white-40321320/) | ÅRSTID | `lamp` | [C6](https://www.ikea.com/gb/en/cat/floor-lamps-10731/?sort=MOST_POPULAR) | dropped (already in the pack) |
| 22 | [Woven rug](https://www.ikea.com/gb/en/p/stroeg-rug-flatwoven-natural-70527051/) · [10527049](https://www.ikea.com/gb/en/p/stroeg-rug-flatwoven-natural-10527049/) | STRÖG | `deco` | [C17](https://www.ikea.com/gb/en/cat/rugs-10653/?sort=MOST_POPULAR) | done, 2 items <!-- strog_woven_rug_* --> |
| 23 | [Entrance mat](https://www.ikea.com/gb/en/p/oesterild-door-mat-indoor-dark-grey-30495207/) · [40511117](https://www.ikea.com/gb/en/p/oesterild-door-mat-indoor-dark-grey-40511117/) | ÖSTERILD | `deco` | [C8](https://www.ikea.com/gb/en/cat/door-mats-10698/?sort=MOST_POPULAR) | done, 2 items <!-- osterild_entrance_mat_* --> |
| 24 | [Picture frame speaker](https://www.ikea.com/gb/en/p/symfonisk-picture-frame-with-wifi-speaker-black-smart-20487316/) | SYMFONISK | `media` | Archive | done, 2 items <!-- symfonisk_frame_speaker_* --> |
| 25 | [Floor speaker lamp](https://www.ikea.com/gb/en/p/symfonisk-floor-lamp-with-wifi-speaker-bamboo-smart-20528289/) | SYMFONISK | `lamp` | Archive | done, 1 item <!-- symfonisk_speaker_lamp_* --> |

## Supplement to Next 200

Selected 1 January 2027. The archive below is separate from the UK popularity lists.
It includes older designs and compatible pieces from the same ranges, including some
still on sale. There is no historical UK rank. Where the original UK listing has gone,
the links give the IKEA catalogue or matching range guide used for the dimensions.
The linked edition can predate the item's final years on sale. The article suffix
identifies the measured version and may differ between countries. NORSBORG uses
configuration names because the guide specifies overall dimensions by arrangement.

The earlier dropped GODMORGON row is retained for the history of that batch.
The archive restores the washstand as a separate cabinet, with basins and tops
placed independently. The larger KARLSTAD is in the [2014 catalogue](https://www.ikea.com/es/es/files/pdf/13/5a/135a5c4b/2014-main-spain-spanish_preview.pdf#page=85).
For [SYMFONISK](https://www.ikea.com/gb/en/customer-service/knowledge/articles/5b49bbe6-5c07-4449-g988-288153f8bc55.html)
the international listing supplies the Gen 2 enclosure dimensions only.
The two further UK batches follow the B and C position convention above.

### N9 – Archive and matching accessories

| # | Model | IKEA name | Group | Source | Status |
| --- | --- | --- | --- | --- | --- |
| 1 | [Glass display tower](https://www.ikea.com/es/es/files/pdf/92/90/9290f708/2015-main-spain-spanish_preview.pdf#page=121) | DETOLF | `storage` | Archive (ES) | done, 2 items <!-- detolf_showcase_* --> |
| 2 | [CD tower](https://www.ikea.com/es/es/files/pdf/92/90/9290f708/2015-main-spain-spanish_preview.pdf#page=121) | GNEDBY | `storage` | Archive (ES) | done, 1 item <!-- gnedby_cd_shelves_* --> |
| 3 | [Bookshelf speaker](https://www.ikea.com/jo/en/p/symfonisk-wifi-bookshelf-speaker-white-smart-gen-2-30506593/) | SYMFONISK | `media` | Archive (JO) | done, 2 items <!-- symfonisk_wifi_speaker_* --> |
| 4 | [Square arm sofa](https://www.ikea.com/es/es/files/pdf/9a/6e/9a6ec496/2012-main-spain-spanish_preview.pdf#page=26) | KARLSTAD | `sofa` | Archive (ES) | done, 2 items <!-- karlstad_square_sofa_* --> |
| 5 | [Folding sofa bed](https://www.ikea.com/es/es/files/pdf/d1/d5/d1d51aa4/2006-main-spain.pdf#page=56) | BEDDINGE | `sofa` | Archive (ES) | done, 1 item <!-- beddinge_foldout_* --> |
| 6 | [Pocket arm sofa](https://www.ikea.com/my/en/files/pdf/7b/40/7b401587/buyingguide_norsborg.pdf) | NORSBORG | `sofa` | Archive (MY) | done, 2 items <!-- norsborg_pocket_sofa_* --> |
| 7 | [Chaise longue](https://www.ikea.com/my/en/files/pdf/7b/40/7b401587/buyingguide_norsborg.pdf) | NORSBORG | `sofa` | Archive (MY) | done, 1 item <!-- norsborg_chaise_* --> |
| 8 | [Sofa with chaise](https://www.ikea.com/my/en/files/pdf/7b/40/7b401587/buyingguide_norsborg.pdf) | NORSBORG | `sofa` | Archive (MY) | done, 5 items <!-- norsborg_corner_sofa_* --> |
| 9 | [Floating drawer unit](https://www.ikea.com/gb/en/files/pdf/74/4c/744c69b3/godmorgon_buying_guide_a4_oct20_uk.pdf) | GODMORGON | `bath` | Archive (GB) | done, 6 items <!-- godmorgon_washstand_* --> |
| 10 | [Open bathroom shelf](https://www.ikea.com/gb/en/files/pdf/74/4c/744c69b3/godmorgon_buying_guide_a4_oct20_uk.pdf) | GODMORGON | `bath` | Archive (GB) | done, 2 items <!-- godmorgon_open_unit_* --> |
| 11 | [Wall cupboard](https://www.ikea.com/gb/en/files/pdf/74/4c/744c69b3/godmorgon_buying_guide_a4_oct20_uk.pdf) | GODMORGON | `bath` | Archive (GB) | done, 2 items <!-- godmorgon_wall_cupboard_* --> |
| 12 | [Tall bathroom cupboard](https://www.ikea.com/gb/en/files/pdf/74/4c/744c69b3/godmorgon_buying_guide_a4_oct20_uk.pdf) | GODMORGON | `bath` | Archive (GB) | done, 2 items <!-- godmorgon_tall_cupboard_* --> |
| 13 | [Mirror cupboard](https://www.ikea.com/gb/en/files/pdf/74/4c/744c69b3/godmorgon_buying_guide_a4_oct20_uk.pdf) | GODMORGON | `bath` | Archive (GB) | done, 5 items <!-- godmorgon_mirror_cabinet_* --> |
| 14 | [Inset washbasin](https://www.ikea.com/gb/en/files/pdf/74/4c/744c69b3/godmorgon_buying_guide_a4_oct20_uk.pdf) | ODENSVIK | `bath` | Archive (GB) | done, 5 items <!-- odensvik_inset_sink_* --> |
| 15 | [Wide rim washbasin](https://www.ikea.com/gb/en/files/pdf/74/4c/744c69b3/godmorgon_buying_guide_a4_oct20_uk.pdf) | BRÅVIKEN | `bath` | Archive (GB) | done, 3 items <!-- braviken_washbasin_* --> |
| 16 | [Round washbasin](https://www.ikea.com/gb/en/files/pdf/74/4c/744c69b3/godmorgon_buying_guide_a4_oct20_uk.pdf) | TÖRNVIKEN | `bath` | Archive (GB) | done, 1 item <!-- tornviken_counter_sink_* --> |
| 17 | [Rectangular washbasin](https://www.ikea.com/gb/en/files/pdf/74/4c/744c69b3/godmorgon_buying_guide_a4_oct20_uk.pdf) | HÖRVIK | `bath` | Archive (GB) | done, 1 item <!-- horvik_counter_sink_* --> |
| 18 | [Deep washbasin](https://www.ikea.com/gb/en/files/pdf/74/4c/744c69b3/godmorgon_buying_guide_a4_oct20_uk.pdf) | KATTEVIK | `bath` | Archive (GB) | done, 1 item <!-- kattevik_counter_sink_* --> |
| 19 | [Vanity top](https://www.ikea.com/gb/en/files/pdf/74/4c/744c69b3/godmorgon_buying_guide_a4_oct20_uk.pdf) | TOLKEN | `bath` | Archive (GB) | done, 2 items <!-- tolken_vanity_top_* --> |
| 20 | [Open storage frame](https://www.ikea.com/in/en/files/pdf/29/69/296922f9/stuva_buying_guide_a4.pdf) | STUVA | `kids` | Archive (IN) | done, 6 items <!-- stuva_open_frame_* --> |
| 21 | [Play bench](https://www.ikea.com/in/en/files/pdf/29/69/296922f9/stuva_buying_guide_a4.pdf) | STUVA | `kids` | Archive (IN) | done, 1 item <!-- stuva_play_bench_* --> |
| 22 | [Children's wardrobe](https://www.ikea.com/in/en/files/pdf/29/69/296922f9/stuva_buying_guide_a4.pdf) | STUVA | `kids` | Archive (IN) | done, 2 items <!-- stuva_wardrobe_* --> |
| 23 | [Toy chest bench](https://www.ikea.com/in/en/files/pdf/29/69/296922f9/stuva_buying_guide_a4.pdf) | STUVA | `kids` | Archive (IN) | done, 1 item <!-- stuva_toy_bench_* --> |
| 24 | [Bench pad](https://www.ikea.com/in/en/files/pdf/29/69/296922f9/stuva_buying_guide_a4.pdf) | HEMMAHOS | `cushion` | Archive (IN) | done, 1 item <!-- hemmahos_bench_pad_* --> |
| 25 | [Wire basket](https://www.ikea.com/in/en/files/pdf/36/f6/36f63ede/algot_buying_guide-20082019.pdf) | ALGOT | `storage` | Archive (IN) | done, 2 items <!-- algot_wire_basket_* --> |

### N10 – Further UK furniture

| # | Model | IKEA name | Group | Source | Status |
| --- | --- | --- | --- | --- | --- |
| 1 | [Chair floor protector](https://www.ikea.com/gb/en/p/kolon-floor-protector-44881100/) | KOLON | `deco` | B24 | done, 1 item <!-- kolon_floor_pad_* --> |
| 2 | [Glass door cabinet](https://www.ikea.com/gb/en/p/lommarp-cabinet-with-glass-doors-dark-blue-green-40383737/) | LOMMARP | `storage` | [C12](https://www.ikea.com/gb/en/cat/display-cabinets-10410/?sort=MOST_POPULAR) | done, 1 item <!-- lommarp_glass_cabinet_* --> |
| 3 | [Low cabinet](https://www.ikea.com/gb/en/p/lommarp-cabinet-dark-blue-green-80415468/) | LOMMARP | `storage` | [C22](https://www.ikea.com/gb/en/cat/cabinets-10409/?sort=MOST_POPULAR) | done, 1 item <!-- lommarp_low_cabinet_* --> |
| 4 | [Touch lid bin](https://www.ikea.com/gb/en/p/brogrund-touch-top-bin-stainless-steel-70433364/) | BROGRUND | `bath` | [C18](https://www.ikea.com/gb/en/cat/bathroom-accessories-10555/?sort=MOST_POPULAR) | done, 1 item <!-- brogrund_touch_bin_* --> |
| 5 | [Counter chair](https://www.ikea.com/gb/en/p/nordviken-bar-stool-with-backrest-counter-height-white-60424690/) | NORDVIKEN | `seating` | [C8](https://www.ikea.com/gb/en/cat/bar-stools-chairs-20864/?sort=MOST_POPULAR) | done, 1 item <!-- nordviken_bar_chair_* --> |
| 6 | [Padded counter chair](https://www.ikea.com/gb/en/p/bergmund-bar-stool-with-backrest-counter-height-black-tibbleby-light-beige-s89640537/) | BERGMUND | `seating` | [C11](https://www.ikea.com/gb/en/cat/bar-stools-chairs-20864/?sort=MOST_POPULAR) | done, 1 item <!-- bergmund_bar_chair_* --> |
| 7 | [Low back counter stool](https://www.ikea.com/gb/en/p/groensta-bar-stool-counter-height-white-in-outdoor-30554635/) | GRÖNSTA | `seating` | [C12](https://www.ikea.com/gb/en/cat/bar-stools-chairs-20864/?sort=MOST_POPULAR) | done, 1 item <!-- gronsta_counter_stool_* --> |
| 8 | [Storage seat module](https://www.ikea.com/gb/en/p/jaettebo-1-seat-module-with-storage-samsala-dark-yellow-green-s39471481/) | JÄTTEBO | `sofa` | [C13](https://www.ikea.com/gb/en/cat/sofas-fu003/?sort=MOST_POPULAR) | done, 1 item <!-- jattebo_single_seat_* --> |
| 9 | [Desk top](https://www.ikea.com/gb/en/p/lagkapten-table-top-white-10460666/) · [40460815](https://www.ikea.com/gb/en/p/lagkapten-table-top-white-40460815/) [30460830](https://www.ikea.com/gb/en/p/lagkapten-table-top-white-stained-oak-effect-30460830/) | LAGKAPTEN | `office` | [C12](https://www.ikea.com/gb/en/cat/desks-computer-desks-20649/?sort=MOST_POPULAR) | done, 3 items <!-- lagkapten_desk_top_* --> |
| 10 | [High back desk chair](https://www.ikea.com/gb/en/p/hattefjaell-office-chair-with-armrests-gunnared-beige-white-20598159/) | HATTEFJÄLL | `office` | [C8](https://www.ikea.com/gb/en/cat/office-chairs-20654/?sort=MOST_POPULAR) | done, 1 item <!-- hattefjall_desk_chair_* --> |
| 11 | [Play table](https://www.ikea.com/gb/en/p/kritter-childrens-table-white-40153859/) | KRITTER | `kids` | [C6](https://www.ikea.com/gb/en/cat/childrens-tables-18768/?sort=MOST_POPULAR) | done, 1 item <!-- kritter_low_table_* --> |
| 12 | [Junior bed](https://www.ikea.com/gb/en/p/kritter-bed-frame-with-slatted-bed-base-white-s69185435/) | KRITTER | `kids` | [C19](https://www.ikea.com/gb/en/cat/kids-beds-18723/?sort=MOST_POPULAR) | done, 1 item <!-- kritter_bed_* --> |
| 13 | [Round patio table](https://www.ikea.com/gb/en/p/tanebro-side-table-in-outdoor-light-grey-beige-60554988/) | TÅNEBRO | `outdoor` | [C3](https://www.ikea.com/gb/en/cat/garden-tables-700191/?sort=MOST_POPULAR) | done, 1 item <!-- tanebro_side_table_* --> |
| 14 | [Folding cafe table](https://www.ikea.com/gb/en/p/fejan-table-outdoor-white-40469019/) | FEJAN | `outdoor` | [C6](https://www.ikea.com/gb/en/cat/garden-tables-700191/?sort=MOST_POPULAR) | done, 1 item <!-- fejan_cafe_table_* --> |
| 15 | [Folding chair](https://www.ikea.com/gb/en/p/fejan-chair-outdoor-foldable-white-10255307/) | FEJAN | `outdoor` | [C1](https://www.ikea.com/gb/en/cat/garden-chairs-21964/?sort=MOST_POPULAR) | done, 1 item <!-- fejan_chair_* --> |
| 16 | [Garden chair](https://www.ikea.com/gb/en/p/groensta-chair-in-outdoor-white-70519763/) | GRÖNSTA | `outdoor` | [C2](https://www.ikea.com/gb/en/cat/garden-chairs-21964/?sort=MOST_POPULAR) | done, 1 item <!-- gronsta_chair_* --> |
| 17 | [Garden armchair](https://www.ikea.com/gb/en/p/groensta-chair-with-armrests-in-outdoor-white-90557886/) | GRÖNSTA | `outdoor` | [C7](https://www.ikea.com/gb/en/cat/garden-chairs-21964/?sort=MOST_POPULAR) | done, 1 item <!-- gronsta_armchair_* --> |
| 18 | [Fibre doormat](https://www.ikea.com/gb/en/p/sindal-door-mat-natural-80047635/) | SINDAL | `deco` | [C9](https://www.ikea.com/gb/en/cat/rugs-10653/?sort=MOST_POPULAR) | done, 1 item <!-- sindal_door_mat_* --> |
| 19 | [Coir mat](https://www.ikea.com/gb/en/p/trampa-door-mat-natural-40399045/) | TRAMPA | `deco` | [C15](https://www.ikea.com/gb/en/cat/rugs-10653/?sort=MOST_POPULAR) | done, 1 item <!-- trampa_door_mat_* --> |
| 20 | [Desktop drawers](https://www.ikea.com/gb/en/p/moppe-mini-chest-of-drawers-birch-plywood-40216357/) · [90623141](https://www.ikea.com/gb/en/p/moppe-mini-chest-of-drawers-birch-plywood-90623141/) | MOPPE | `office` | [C7](https://www.ikea.com/gb/en/cat/desk-accessories-10573/?sort=MOST_POPULAR) | done, 2 items <!-- moppe_mini_chest_* --> |
| 21 | [Monitor riser](https://www.ikea.com/gb/en/p/vattenkar-laptop-monitor-stand-birch-80541565/) | VATTENKAR | `office` | [C8](https://www.ikea.com/gb/en/cat/desk-accessories-10573/?sort=MOST_POPULAR) | done, 1 item <!-- vattenkar_monitor_riser_* --> |
| 22 | [Desk shelf](https://www.ikea.com/gb/en/p/vattenkar-desktop-shelf-white-20541568/) | VATTENKAR | `office` | [C14](https://www.ikea.com/gb/en/cat/desk-accessories-10573/?sort=MOST_POPULAR) | done, 1 item <!-- vattenkar_shelf_* --> |
| 23 | [Tiered plant bench](https://www.ikea.com/gb/en/p/satsumas-plant-stand-bamboo-white-90258156/) | SATSUMAS | `plant` | [C13](https://www.ikea.com/gb/en/cat/plant-stands-movers-20494/?sort=MOST_POPULAR) | done, 1 item <!-- satsumas_plant_bench_* --> |
| 24 | [Bathroom bin](https://www.ikea.com/gb/en/p/florsjoen-waste-bin-beige-60604865/) | FLORSJÖN | `bath` | [C12](https://www.ikea.com/gb/en/cat/waste-paper-pedal-bins-16215/?sort=MOST_POPULAR) | done, 1 item <!-- florsjon_waste_bin_* --> |
| 25 | [Cot with drawer](https://www.ikea.com/gb/en/p/gonatt-cot-with-drawer-white-90467089/) | GONATT | `kids` | [C8](https://www.ikea.com/gb/en/cat/cots-and-cot-beds-45781/?sort=MOST_POPULAR) | done, 1 item <!-- gonatt_cot_* --> |

### N11 – UK lighting and decoration

| # | Model | IKEA name | Group | Source | Status |
| --- | --- | --- | --- | --- | --- |
| 1 | [Planter](https://www.ikea.com/gb/en/p/sandkoersbaer-plant-pot-in-outdoor-beige-90621825/) | SANDKÖRSBÄR | `plant` | [C2](https://www.ikea.com/gb/en/cat/outdoor-plant-pots-30436/?sort=MOST_POPULAR) | done, 1 item <!-- sandkorsbar_pot_* --> |
| 2 | [Plant pot](https://www.ikea.com/gb/en/p/honungspalm-plant-pot-in-outdoor-green-40641345/) · [90641343](https://www.ikea.com/gb/en/p/honungspalm-plant-pot-in-outdoor-blue-90641343/) | HONUNGSPALM | `plant` | [C3](https://www.ikea.com/gb/en/cat/outdoor-plant-pots-30436/?sort=MOST_POPULAR) | done, 2 items <!-- honungspalm_pot_* --> |
| 3 | [Fluted pot](https://www.ikea.com/gb/en/p/gradvis-plant-pot-in-outdoor-black-50494792/) · [60414078](https://www.ikea.com/gb/en/p/gradvis-plant-pot-pink-60414078/) | GRADVIS | `plant` | [C6](https://www.ikea.com/gb/en/cat/outdoor-plant-pots-30436/?sort=MOST_POPULAR) | done, 2 items <!-- gradvis_pot_* --> |
| 4 | [Hanging planter](https://www.ikea.com/gb/en/p/chilistran-hanging-planter-in-outdoor-white-70492264/) | CHILISTRÅN | `plant` | [C9](https://www.ikea.com/gb/en/cat/outdoor-plant-pots-30436/?sort=MOST_POPULAR) | done, 1 item <!-- chilistran_planter_* --> |
| 5 | [Plant pot](https://www.ikea.com/gb/en/p/kvastspirea-plant-pot-in-outdoor-off-white-20611028/) | KVASTSPIREA | `plant` | [C11](https://www.ikea.com/gb/en/cat/outdoor-plant-pots-30436/?sort=MOST_POPULAR) | done, 1 item <!-- kvastspirea_pot_* --> |
| 6 | [Zinc pot](https://www.ikea.com/gb/en/p/bintje-plant-pot-galvanised-80334127/) | BINTJE | `plant` | [C3](https://www.ikea.com/gb/en/cat/indoor-plant-pots-10778/?sort=MOST_POPULAR) | done, 1 item <!-- bintje_pot_* --> |
| 7 | [Metal pot](https://www.ikea.com/gb/en/p/daidai-plant-pot-brass-colour-70359401/) | DAIDAI | `plant` | [C5](https://www.ikea.com/gb/en/cat/indoor-plant-pots-10778/?sort=MOST_POPULAR) | done, 1 item <!-- daidai_pot_* --> |
| 8 | [Textured planter](https://www.ikea.com/gb/en/p/glaciaerbjoern-plant-pot-white-50632816/) · [70632815](https://www.ikea.com/gb/en/p/glaciaerbjoern-plant-pot-white-70632815/) | GLACIÄRBJÖRN | `plant` | [C6](https://www.ikea.com/gb/en/cat/indoor-plant-pots-10778/?sort=MOST_POPULAR) | done, 2 items <!-- glaciarbjorn_pot_* --> |
| 9 | [Plant pot](https://www.ikea.com/gb/en/p/broktrast-plant-pot-in-outdoor-dark-grey-70635395/) | BROKTRAST | `plant` | [C8](https://www.ikea.com/gb/en/cat/indoor-plant-pots-10778/?sort=MOST_POPULAR) | done, 1 item <!-- broktrast_pot_* --> |
| 10 | [Glass carafe](https://www.ikea.com/gb/en/p/karaff-carafe-clear-glass-00342975/) | KARAFF | `vase` | [C1](https://www.ikea.com/gb/en/cat/vases-10776/?sort=MOST_POPULAR) | done, 1 item <!-- karaff_carafe_* --> |
| 11 | [Bud vase](https://www.ikea.com/gb/en/p/grasparv-vase-clear-glass-20639782/) | GRÅSPARV | `vase` | [C2](https://www.ikea.com/gb/en/cat/vases-10776/?sort=MOST_POPULAR) | done, 1 item <!-- grasparv_vase_* --> |
| 12 | [Lantern vase](https://www.ikea.com/gb/en/p/pomp-vase-lantern-clear-glass-80326537/) | POMP | `vase` | [C6](https://www.ikea.com/gb/en/cat/vases-10776/?sort=MOST_POPULAR) | done, 1 item <!-- pomp_lantern_vase_* --> |
| 13 | [Face vase](https://www.ikea.com/gb/en/p/froevaext-vase-pink-60637738/) · [60591919](https://www.ikea.com/gb/en/p/froevaext-vase-white-60591919/) | FRÖVÄXT | `vase` | [C7](https://www.ikea.com/gb/en/cat/vases-10776/?sort=MOST_POPULAR) | done, 2 items <!-- frovaxt_vase_* --> |
| 14 | [Tall vase](https://www.ikea.com/gb/en/p/kaellarhals-vase-orange-50583712/) | KÄLLARHALS | `vase` | [C8](https://www.ikea.com/gb/en/cat/vases-10776/?sort=MOST_POPULAR) | done, 1 item <!-- kallarhals_vase_* --> |
| 15 | [Lantern table lamp](https://www.ikea.com/gb/en/p/taernaby-table-lamp-dimmable-anthracite-20323891/) | TÄRNABY | `lamp` | [C10](https://www.ikea.com/gb/en/cat/table-lamps-10732/?sort=MOST_POPULAR) | done, 1 item <!-- tarnaby_table_lamp_* --> |
| 16 | [Column floor lamp](https://www.ikea.com/gb/en/p/vidja-floor-lamp-white-80309203/) | VIDJA | `lamp` | [C12](https://www.ikea.com/gb/en/cat/floor-lamps-10731/?sort=MOST_POPULAR) | done, 1 item <!-- vidja_floor_light_* --> |
| 17 | [Flush light](https://www.ikea.com/gb/en/p/barlast-led-ceiling-wall-lamp-white-90526003/) | BARLAST | `lamp` | [C2](https://www.ikea.com/gb/en/cat/ceiling-lamps-18752/?sort=MOST_POPULAR) | done, 2 items <!-- barlast_ceiling_wall_* --> |
| 18 | [Ceiling light](https://www.ikea.com/gb/en/p/trubbrufse-ceiling-lamp-sedge-90601337/) | TRUBBRUFSE | `lamp` | [C3](https://www.ikea.com/gb/en/cat/ceiling-lamps-18752/?sort=MOST_POPULAR) | done, 1 item <!-- trubbrufse_ceiling_* --> |
| 19 | [Ceiling lamp](https://www.ikea.com/gb/en/p/kaerrnocka-ceiling-lamp-white-50599402/) | KÄRRNOCKA | `lamp` | [C6](https://www.ikea.com/gb/en/cat/ceiling-lamps-18752/?sort=MOST_POPULAR) | done, 1 item <!-- karrnocka_ceiling_* --> |
| 20 | [Ceiling light](https://www.ikea.com/gb/en/p/hamnfyr-ceiling-lamp-white-40573539/) | HAMNFYR | `lamp` | [C8](https://www.ikea.com/gb/en/cat/ceiling-lamps-18752/?sort=MOST_POPULAR) | done, 1 item <!-- hamnfyr_ceiling_* --> |
| 21 | [Smart flush light](https://www.ikea.com/gb/en/p/stoftmoln-led-ceiling-wall-lamp-smart-wireless-dimmable-warm-white-white-50517798/) | STOFTMOLN | `lamp` | [C9](https://www.ikea.com/gb/en/cat/ceiling-lamps-18752/?sort=MOST_POPULAR) | done, 2 items <!-- stoftmoln_ceiling_wall_* --> |
| 22 | [Globe light](https://www.ikea.com/gb/en/p/frihult-ceiling-wall-lamp-stainless-steel-colour-20431560/) | FRIHULT | `lamp` | [C13](https://www.ikea.com/gb/en/cat/ceiling-lamps-18752/?sort=MOST_POPULAR) | done, 2 items <!-- frihult_ceiling_wall_* --> |
| 23 | [Candle lantern](https://www.ikea.com/gb/en/p/guldbraxen-lantern-for-tealight-in-outdoor-pale-grey-green-10639805/) · [70639807](https://www.ikea.com/gb/en/p/guldbraxen-lantern-for-pillar-candle-in-out-white-70639807/) | GULDBRAXEN | `candle` | [C11](https://www.ikea.com/gb/en/cat/lanterns-20491/?sort=MOST_POPULAR) | done, 2 items <!-- guldbraxen_lantern_* --> |
| 24 | [Plant stand](https://www.ikea.com/gb/en/p/langnaebb-plant-stand-in-outdoor-white-10621725/) | LÅNGNÄBB | `plant` | [C1](https://www.ikea.com/gb/en/cat/plant-stands-movers-20494/?sort=MOST_POPULAR) | done, 1 item <!-- langnabb_plant_stand_* --> |
| 25 | [Plant stand](https://www.ikea.com/gb/en/p/daksjus-plant-stand-bamboo-10567021/) · [70567018](https://www.ikea.com/gb/en/p/daksjus-plant-stand-bamboo-70567018/) | DAKSJUS | `plant` | [C11](https://www.ikea.com/gb/en/cat/plant-stands-movers-20494/?sort=MOST_POPULAR) | done, 2 items <!-- daksjus_plant_stand_* --> |
