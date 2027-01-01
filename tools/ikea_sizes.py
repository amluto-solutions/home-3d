"""IKEA dimensions, in cm. See docs/ikea-uk-models.md for sources.

Each row gives family, IKEA name, English name, group, search terms, recipe,
then variants (article or configuration, width, depth, height, layout).
"""

MODELS = [
    # Batch 1
    ("parkla_storage_case", "PÄRKLA", "Clothes storage case", "storage", ["white","orange"], "storage", [
        ("50395382", 55, 49, 19, ""),
        ("00601105", 55, 49, 30, ""),
    ]),
    ("dimpa_zip_storage_bag", "DIMPA", "Zip storage bag", "storage", ["transparent"], "storage", [
        ("10056770", 65, 22, 65, ""),
    ]),
    ("frakta_picnic_bag", "FRAKTA", "Insulated picnic bag", "storage", ["blue"], "storage", [
        ("50448069", 38, 20, 40, ""),
    ]),
    ("nojig_open_organiser", "NOJIG", "Open organiser", "storage", ["plastic","beige"], "storage", [
        ("20468105", 20, 25, 10, ""),
        ("60477037", 10, 10, 5, ""),
        ("70457487", 10, 20, 5, ""),
        ("50468104", 15, 20, 5, ""),
    ]),
    ("klunka_laundry_sack", "KLUNKA", "Striped laundry sack", "household", ["white","black"], "storage", [
        ("50364371", 36, 36, 60, ""),
    ]),
    ("tjabba_magazine_file", "TJABBA", "Magazine file", "office", ["white"], "storage", [
        ("10492455", 10, 25, 30, ""),
    ]),
    ("skubb_storage_case", "SKUBB", "Underbed storage case", "storage", ["white"], "storage", [
        ("20591049", 90, 53, 19, ""),
        ("60591047", 43, 53, 19, ""),
        ("10591059", 65, 53, 19, ""),
    ]),
    ("vattentrag_storage_box", "VATTENTRÅG", "Lidded storage box", "storage", ["brown","cardboard"], "storage", [
        ("20551091", 32, 23, 10, ""),
    ]),
    ("plogsvang_storage_basket", "PLOGSVÄNG", "Small storage basket", "storage", ["white"], "storage", [
        ("20593454", 15, 20, 10, ""),
        ("30641435", 20, 25, 10, ""),
    ]),
    ("dundergubbe_packing_box", "DUNDERGUBBE", "Packing box", "storage", ["brown"], "storage", [
        ("40534562", 64, 34, 40, ""),
    ]),
    ("knagglig_slatted_crate", "KNAGGLIG", "Slatted crate", "storage", ["pine"], "storage", [
        ("10292357", 23, 31, 15, ""),
        ("70292359", 46, 31, 25, ""),
    ]),
    ("pappis_archive_box", "PAPPIS", "Archive box", "storage", ["brown"], "storage", [
        ("00100467", 25, 34, 26, ""),
    ]),
    ("purrpingla_storage_case", "PURRPINGLA", "Fabric storage case", "storage", ["textile","beige"], "storage", [
        ("00612255", 43, 53, 19, ""),
        ("30612254", 34, 51, 28, ""),
    ]),
    ("labbsal_woven_cube_basket", "LABBSAL", "Woven cube basket", "storage", ["handmade water hyacinth"], "storage", [
        ("80500796", 32, 34, 32, ""),
    ]),
    ("gnabbas_storage_cube", "GNABBAS", "Foldable storage cube", "storage", ["black","natural"], "storage", [
        ("60400298", 32, 35, 32, ""),
    ]),
    ("knipsa_sedge_cube_basket", "KNIPSA", "Sedge cube basket", "storage", ["sedge"], "storage", [
        ("20110540", 32, 33, 32, ""),
    ]),
    ("kalken_round_basket", "KÄLKEN", "Round basket", "storage", ["jute"], "storage", [
        ("60624038", 46, 46, 40, ""),
    ]),
    ("lustigkurre_storage_basket", "LUSTIGKURRE", "Woven storage basket", "storage", ["natural water hyacinth","seagrass"], "storage", [
        ("30457328", 32, 33, 32, ""),
    ]),
    ("bekna_rectangular_basket", "BEKNA", "Rectangular basket", "storage", ["plastic rattan"], "storage", [
        ("10513392", 25, 35, 20, ""),
    ]),
    ("byholma_willow_basket", "BYHOLMA", "Willow basket", "storage", ["grey"], "storage", [
        ("00159014", 25, 29, 15, ""),
    ]),
    ("fladis_sedge_basket", "FLÅDIS", "Folding sedge basket", "storage", ["sedge"], "storage", [
        ("60322173", 25, 25, 32, ""),
        ("60322173", 25, 25, 18, "folded"),
    ]),
    ("ljungan_jute_basket", "LJUNGAN", "Jute basket", "storage", ["natural","bleached"], "storage", [
        ("70527881", 25, 30, 20, ""),
    ]),
    ("parkla_laundry_bag", "PÄRKLA", "Laundry bag", "household", ["white"], "storage", [
        ("20632257", 40, 40, 60, ""),
    ]),
    ("purrpingla_bag_on_stand", "PURRPINGLA", "Laundry bag on stand", "household", ["beige"], "storage", [
        ("40609406", 20.5, 44, 57, ""),
    ]),
    # Batch 2
    ("blanda_glass_serving_bowl", "BLANDA", "Glass serving bowl", "kitchen", ["clear glass"], "accessory", [
        ("90057252", 20, 20, 9, ""),
    ]),
    ("koncis_pan_with_rack", "KONCIS", "Roasting pan with rack", "kitchen", ["stainless steel","roasting tin","oven"], "accessory", [
        ("10099053", 40, 32, 6.5, ""),
    ]),
    ("ikea365_ceramic_bowl", "IKEA 365+", "Ceramic bowl", "kitchen", ["rounded sides white"], "accessory", [
        ("20278351", 16, 16, 7, ""),
        ("50258950", 13, 13, 6, ""),
        ("80279687", 22, 22, 10, ""),
    ]),
    ("dagotto_desk_footrest", "DAGOTTO", "Desk footrest", "office", ["black","foot rest","office"], "accessory", [
        ("40240989", 49, 38, 15, ""),
    ]),
    ("variera_pan_lid_rack", "VARIERA", "Adjustable pan lid rack", "kitchen", ["stainless steel"], "accessory", [
        ("70154800", 8.5, 14.5, 10, ""),
        ("70154800", 50, 14.5, 10, "extended"),
    ]),
    ("stenerik_laptop_riser", "STENERIK", "Laptop riser", "office", ["white"], "accessory", [
        ("30564012", 26, 24, 14, ""),
    ]),
    ("ordning_steel_utensil_pot", "ORDNING", "Steel utensil pot", "kitchen", ["stainless steel","utensils","holder"], "accessory", [
        ("30011832", 12, 12, 13.5, ""),
    ]),
    ("snurrad_fridge_tray", "SNURRAD", "Rotating fridge tray", "kitchen", ["transparent","lazy susan","turntable"], "accessory", [
        ("90506104", 42, 28, 4, ""),
    ]),
    ("sparka_soft_football", "SPARKA", "Soft football", "kids", ["football","black white"], "accessory", [
        ("20506763", 20, 20, 20, ""),
    ]),
    ("malinda_chair_cushion", "MALINDA", "Padded chair cushion", "cushion", ["light beige","seat","chair pad"], "accessory", [
        ("00202692", 40, 38, 7, ""),
    ]),
    ("lockig_potty", "LOCKIG", "Potty", "kids", ["white","turquoise"], "accessory", [
        ("40591581", 27, 36, 28, ""),
    ]),
    ("variera_wall_bag_dispenser", "VARIERA", "Wall bag dispenser", "kitchen", ["white"], "accessory", [
        ("80010222", 16, 13, 45, ""),
    ]),
    ("finsmak_glass_tealight_cup", "FINSMAK", "Glass tealight cup", "candle", ["clear glass"], "accessory", [
        ("00470982", 5, 5, 3.5, ""),
    ]),
    ("fridfull_woven_planter", "FRIDFULL", "Woven planter", "plant", ["water hyacinth"], "accessory", [
        ("90155870", 15, 15, 13, ""),
        ("90628285", 23, 23, 21, ""),
        ("70513412", 28, 28, 25, ""),
    ]),
    ("murvel_shoe_stacker", "MURVEL", "Shoe stacker", "storage", ["grey"], "accessory", [
        ("20434832", 14, 24, 14, ""),
        ("60611366", 27, 25, 14, ""),
    ]),
    ("padrag_fluted_vase", "PÅDRAG", "Fluted vase", "vase", ["clear glass"], "accessory", [
        ("10470991", 12, 12, 17, ""),
    ]),
    ("dirigera_smart_home_hub", "DIRIGERA", "Smart home hub", "tech", ["white smart"], "accessory", [
        ("50503409", 11.2, 11.2, 2.7, ""),
    ]),
    ("pelarboj_pencil_lamp", "PELARBOJ", "Pencil lamp", "lamp", ["multicolour"], "accessory", [
        ("90423019", 10, 10, 29, ""),
    ]),
    ("chiafron_patterned_planter", "CHIAFRÖN", "Patterned planter", "plant", ["white"], "accessory", [
        ("00441904", 11, 11, 10, ""),
        ("60475793", 17, 17, 16, ""),
    ]),
    ("ragkorn_basket_planter", "RÅGKORN", "Basket planter", "plant", ["indoor","outdoor dark grey","beige"], "accessory", [
        ("00407556", 28, 28, 31, ""),
        ("40407559", 37, 37, 39, ""),
    ]),
    ("parlband_tealight_holder", "PÄRLBAND", "Framed tealight holder", "candle", ["gold-colour"], "accessory", [
        ("50348545", 9, 9, 10, ""),
    ]),
    ("utsadd_woven_dog_bed", "UTSÅDD", "Woven dog bed", "pets", ["rattan"], "accessory", [
        ("70570884", 80, 50, 20, ""),
    ]),
    ("ledsjo_vanity_light_bar", "LEDSJÖ", "Vanity light bar", "lamp", ["stainless steel"], "accessory", [
        ("80529790", 60, 11, 6, ""),
    ]),
    ("musik_mirror_light_strip", "MUSIK", "Mirror light strip", "lamp", ["chrome-plated"], "accessory", [
        ("20400016", 60, 6.4, 3.7, ""),
    ]),
    ("hallbar_recycling_bin", "HÅLLBAR", "Recycling bin", "household", ["light grey"], "accessory", [
        ("90432194", 20, 16.2, 17.1, ""),
        ("80398058", 26.3, 21.2, 32.6, ""),
        ("20420203", 26.3, 38.6, 32.6, ""),
        ("50420206", 25.1, 38.8, 55, ""),
    ]),
    # Batch 3
    ("havsta_panelled_cupboard", "HAVSTA", "Panelled cupboard", "storage", ["white","grey-beige"], "shelves", [
        ("00529242", 81, 47, 89, ""),
    ]),
    ("hyllis_steel_shelves", "HYLLIS", "Steel shelves", "storage", ["indoor","outdoor"], "shelves", [
        ("00278578", 60, 27, 140, ""),
        ("30428326", 60, 27, 74, ""),
    ]),
    ("baggebo_slim_bookcase", "BAGGEBO", "Slim bookcase", "storage", ["white"], "shelves", [
        ("20436713", 50, 25, 160, ""),
    ]),
    ("hemnes_pine_bookcase", "HEMNES", "Pine bookcase", "storage", ["white stain","light brown","grey-green","light brown stained","black-brown"], "shelves", [
        ("60413502", 90, 37, 197, ""),
    ]),
    ("kallax_shelves_on_a_stand", "KALLAX", "Cube shelves on a stand", "storage", ["black-brown","black","grey wood effect","white stained oak effect","white","high-gloss"], "shelves", [
        ("s29442677", 147, 39, 94, ""),
    ]),
    ("brimnes_with_drawers", "BRIMNES", "Bookcase with drawers", "storage", ["white","black"], "shelves", [
        ("90301225", 60, 35, 190, ""),
    ]),
    ("billy_with_panel_doors", "BILLY / OXBERG", "Bookcase with panel doors", "storage", ["white","brown walnut effect","oak effect","black oak effect"], "shelves", [
        ("s49280042", 80, 30, 106, ""),
        ("s29281066", 80, 30, 202, ""),
        ("s69287392", 40, 30, 106, ""),
        ("s69287392", 40, 30, 106, "right hinge"),
        ("s79304126", 40, 41, 202, ""),
        ("s79304126", 40, 41, 202, "right hinge"),
        ("s59304127", 80, 41, 202, ""),
    ]),
    ("besta_open_shelf_unit", "BESTÅ", "Open shelf unit", "storage", ["white","white stained oak effect","black-brown","dark grey"], "shelves", [
        ("s09590409", 60, 40, 193, ""),
    ]),
    ("baggebo_mesh_side_shelving", "BAGGEBO", "Mesh side shelving", "storage", ["metal","white"], "shelves", [
        ("50481172", 60, 25, 116, ""),
    ]),
    ("fjallbo_steel_wall_shelf", "FJÄLLBO", "Wood and steel wall shelf", "storage", ["black"], "shelves", [
        ("80421247", 101, 20, 21, ""),
    ]),
    ("fargsattare_shelf_rack", "FÄRGSÄTTARE", "Wall shelf rack", "storage", ["green"], "shelves", [
        ("70595785", 60, 16.2, 74, ""),
    ]),
    ("eket_wall_cube", "EKET", "Wall cube", "storage", ["white"], "shelves", [
        ("s39285808", 35, 25, 35, ""),
        ("s49285817", 35, 35, 35, ""),
    ]),
    ("svenshult_wire_wall_shelf", "SVENSHULT", "Wire wall shelf", "storage", ["grey-green"], "shelves", [
        ("90557259", 60, 20, 35, ""),
    ]),
    ("gullhult_display_shelf", "GULLHULT", "Wall display shelf", "storage", ["black","pine antique effect"], "shelves", [
        ("80417735", 30, 21, 40, ""),
    ]),
    ("blaliden_display_tower", "BLÅLIDEN", "Glass display tower", "storage", ["black","white"], "shelves", [
        ("00520519", 35, 32, 151, ""),
        ("00520519", 35, 32, 151, "right hinge"),
    ]),
    ("baggebo_slim_glass_cabinet", "BAGGEBO", "Slim glass cabinet", "storage", ["metal","white"], "shelves", [
        ("80502998", 34, 30, 116, ""),
        ("80502998", 34, 30, 116, "right hinge"),
    ]),
    ("rudsta_display_cabinet", "RUDSTA", "Metal display cabinet", "storage", ["anthracite","blue"], "shelves", [
        ("50450137", 80, 37, 120, ""),
        ("60434825", 42, 37, 155, ""),
    ]),
    ("milsbo_tall_display_case", "MILSBO", "Tall display case", "storage", ["anthracite","white"], "shelves", [
        ("30396448", 73, 42, 175, ""),
    ]),
    ("brimnes_front_bookcase", "BRIMNES", "Glass front bookcase", "storage", ["black","white"], "shelves", [
        ("10409871", 80, 35, 190, ""),
    ]),
    ("brimnes_two_door_cupboard", "BRIMNES", "Two door cupboard", "storage", ["glass","black","white"], "shelves", [
        ("00300664", 78, 41, 95, ""),
    ]),
    ("fabrikor_display_case", "FABRIKÖR", "Glass display case", "storage", ["dark grey","dark yellow"], "shelves", [
        ("00242278", 57, 47, 150, ""),
        ("00242278", 57, 47, 150, "right hinge"),
    ]),
    ("kallax_with_four_inserts", "KALLAX", "Cube shelves with four inserts", "storage", ["white","brown walnut effect","black-brown","light grey-blue wave shaped","high-gloss","white stained oak effect"], "shelves", [
        ("s59278307", 146.5, 39, 76.5, ""),
        ("s59278307", 76.5, 39, 146.5, "turned"),
    ]),
    ("eket_door_cube_cabinet", "EKET", "Double door cube cabinet", "storage", ["brown walnut effect","white","dark grey"], "shelves", [
        ("20574587", 70, 35, 70, ""),
    ]),
    ("ivar_pine_cabinet", "IVAR", "Pine cabinet", "storage", ["pine"], "shelves", [
        ("70033766", 80, 50, 83, ""),
    ]),
    ("eket_twin_drawer_cube", "EKET", "Twin drawer cube", "storage", ["white"], "shelves", [
        ("30428915", 35, 35, 35, ""),
    ]),
    # Batch 4
    ("fagelfjallet_bedside_table", "FÅGELFJÄLLET", "Narrow bedside table", "bed", ["off-white","dark grey-blue"], "bedroom", [
        ("60598609", 32, 41, 56, ""),
        ("60598609", 32, 41, 56, "right hinge"),
    ]),
    ("gullaberg_bedside_cabinet", "GULLABERG", "Bedside cabinet", "bed", ["white","grey"], "bedroom", [
        ("20561740", 53, 43, 69, ""),
        ("20561764", 38, 40, 75, ""),
    ]),
    ("radmanso_bedside_table", "RÅDMANSÖ", "Bedside table", "bed", ["brown walnut effect"], "bedroom", [
        ("80593597", 54, 38, 58, ""),
    ]),
    ("brimnes_drawer_table", "BRIMNES", "Bedside drawer table", "bed", ["white"], "bedroom", [
        ("10234942", 39, 41, 53, ""),
    ]),
    ("knarrevik_bedside_table", "KNARREVIK", "Metal bedside table", "bed", ["black"], "bedroom", [
        ("00576318", 37, 28, 45, ""),
        ("20569977", 42, 33.5, 52, ""),
    ]),
    ("tonstad_bedside_table", "TONSTAD", "Bedside table", "bed", ["oak veneer","brown stained oak veneer","off-white"], "bedroom", [
        ("80489322", 40, 40, 59, ""),
    ]),
    ("hauga_bedside_cabinet", "HAUGA", "Bedside cabinet", "bed", ["white"], "bedroom", [
        ("00488963", 40, 36, 63, ""),
    ]),
    ("vikhammer_drawer_table", "VIKHAMMER", "Bedside drawer table", "bed", ["black"], "bedroom", [
        ("20388972", 40, 39, 65, ""),
    ]),
    ("lastare_four_drawer_chest", "LASTARE", "Four drawer chest", "storage", ["white"], "bedroom", [
        ("60599350", 80, 42, 100, ""),
        ("20599352", 40, 42, 100, ""),
        ("40599351", 60, 42, 100, ""),
    ]),
    ("brimnes_four_drawer_chest", "BRIMNES", "Tall four drawer chest", "storage", ["white","frosted glass"], "bedroom", [
        ("90392046", 78, 46, 124, ""),
    ]),
    ("radmanso_six_drawer_chest", "RÅDMANSÖ", "Wide six drawer chest", "storage", ["brown walnut effect"], "bedroom", [
        ("90593605", 159, 48, 81, ""),
    ]),
    ("rast_three_drawer_chest", "RAST", "Pine three drawer chest", "storage", ["pine"], "bedroom", [
        ("20609860", 60, 35, 59, ""),
    ]),
    ("fagelfjallet_door_wardrobe", "FÅGELFJÄLLET", "Two door wardrobe", "storage", ["off-white","dark grey-blue"], "bedroom", [
        ("40598610", 82, 60, 194, ""),
    ]),
    ("pelleplutt_cot_mattress", "PELLEPLUTT", "Foam cot mattress", "bed", ["white"], "bedroom", [
        ("70609240", 60, 120, 6, ""),
    ]),
    ("krummelur_cot_mattress", "KRUMMELUR", "Reversible cot mattress", "bed", ["white"], "bedroom", [
        ("60593409", 60, 120, 8, ""),
        ("00593412", 70, 140, 8, ""),
    ]),
    ("skonast_cot_mattress", "SKÖNAST", "Padded cot mattress", "bed", ["white"], "bedroom", [
        ("30593590", 60, 120, 10, ""),
        ("70593593", 70, 140, 10, ""),
    ]),
    ("vestmarka_spring_mattress", "VESTMARKA", "Spring mattress", "bed", ["medium firm","light blue","standard double"], "bedroom", [
        ("90451309", 135, 190, 18, ""),
        ("10451313", 150, 200, 18, ""),
    ]),
    ("underlig_junior_mattress", "UNDERLIG", "Junior mattress", "bed", ["white"], "bedroom", [
        ("50593768", 70, 160, 10, ""),
    ]),
    ("agotnes_foam_mattress", "ÅGOTNES", "Foam mattress", "bed", ["firm","light blue"], "bedroom", [
        ("40480861", 90, 200, 10, ""),
        ("00480863", 90, 190, 10, ""),
        ("40480856", 80, 200, 10, ""),
    ]),
    ("vannareid_spring_mattress", "VANNAREID", "Pocket spring mattress", "bed", ["firm","beige"], "bedroom", [
        ("10486732", 80, 200, 12, ""),
    ]),
    ("vagstranda_spring_mattress", "VÅGSTRANDA", "Deep pocket spring mattress", "bed", ["firm","light blue","standard double"], "bedroom", [
        ("10450785", 135, 190, 28, ""),
        ("70470403", 90, 190, 28, ""),
        ("10470401", 150, 200, 28, ""),
        ("20470405", 180, 200, 28, ""),
    ]),
    ("abygda_foam_mattress", "ÅBYGDA", "Foam mattress", "bed", ["firm","white","standard double"], "bedroom", [
        ("00481508", 135, 190, 16, ""),
        ("00481513", 90, 190, 16, ""),
        ("40481511", 150, 200, 16, ""),
        ("90481491", 90, 200, 16, ""),
    ]),
    ("vadso_coil_spring_mattress", "VADSÖ", "Coil spring mattress", "bed", ["firm","light blue","standard double"], "bedroom", [
        ("20451336", 135, 190, 17, ""),
        ("80451244", 90, 190, 17, ""),
    ]),
    ("akrehamn_foam_mattress", "ÅKREHAMN", "Foam mattress", "bed", ["firm","white","standard double"], "bedroom", [
        ("60481690", 135, 190, 20, ""),
        ("80481694", 90, 190, 20, ""),
        ("20481692", 150, 200, 20, ""),
    ]),
    ("jattetrott_cot_mattress", "JÄTTETRÖTT", "Pocket spring cot mattress", "bed", ["white"], "bedroom", [
        ("30593401", 70, 140, 11, ""),
    ]),
    # Batch 5
    ("skogsta_acacia_bench", "SKOGSTA", "Acacia bench", "seating", ["acacia","seat","timber"], "utility", [
        ("30297957", 120, 34, 45, ""),
    ]),
    ("nammaro_garden_seat", "NÄMMARÖ", "Modular garden seat", "outdoor", ["outdoor","light brown stained"], "utility", [
        ("10510299", 63, 63, 30, ""),
    ]),
    ("grillskar_outdoor_island", "GRILLSKÄR", "Outdoor island", "outdoor", ["black","stainless steel outdoor"], "utility", [
        ("50471446", 86, 61, 92, ""),
    ]),
    ("frost_clothes_airer", "FROST", "Folding clothes airer", "household", ["indoor","outdoor","white"], "utility", [
        ("40244831", 134, 59, 93, ""),
    ]),
    ("nammaro_garden_table", "NÄMMARÖ", "Garden table", "outdoor", ["outdoor","light brown stained"], "utility", [
        ("20510307", 140, 75, 75, ""),
        ("00510308", 75, 63, 75, ""),
        ("50586701", 130, 130, 75, ""),
    ]),
    ("nammaro_garden_screen", "NÄMMARÖ", "Garden screen", "outdoor", ["light brown stained indoor","outdoor"], "utility", [
        ("20532743", 80, 50, 140, ""),
    ]),
    ("grejig_stackable_shoe_rack", "GREJIG", "Stackable shoe rack", "storage", ["grey"], "utility", [
        ("20620061", 58, 27, 17, ""),
    ]),
    ("vasskar_shoe_shelf", "VASSKÄR", "Shoe shelf", "storage", ["bamboo"], "utility", [
        ("80624645", 60, 30, 35, ""),
    ]),
    ("alganas_tiered_shoe_rack", "ÄLGANÄS", "Tiered shoe rack", "storage", ["black"], "utility", [
        ("20585883", 76, 24, 59, ""),
    ]),
    ("tjusig_shoe_rack", "TJUSIG", "Shoe rack", "storage", ["black"], "utility", [
        ("10152639", 79, 32, 37, ""),
    ]),
    ("rigga_garment_rail", "RIGGA", "Adjustable garment rail", "storage", ["white"], "utility", [
        ("50231630", 111, 51, 126, ""),
        ("50231630", 111, 51, 175, "raised"),
    ]),
    ("nipasen_coat_tree", "NIPÅSEN", "Coat tree", "storage", ["black"], "utility", [
        ("50586150", 56, 56, 181, ""),
    ]),
    ("grafjallet_and_shoe_rack", "GRÅFJÄLLET", "Clothes and shoe rack", "storage", ["anthracite"], "utility", [
        ("00570222", 90, 36, 175, ""),
    ]),
    ("kallso_shoe_storage_bench", "KALLSÖ", "Shoe storage bench", "seating", ["grey"], "utility", [
        ("20599328", 80, 38, 56, ""),
    ]),
    ("perjohan_storage_bench", "PERJOHAN", "Storage bench", "seating", ["pine"], "utility", [
        ("60485339", 100, 28, 45, ""),
    ]),
    ("nipasen_shoe_bench", "NIPÅSEN", "Shoe bench", "seating", ["black"], "utility", [
        ("20586142", 79, 35, 52, ""),
    ]),
    ("jonaxel_wire_basket_unit", "JONAXEL", "Wire basket unit", "storage", ["white"], "utility", [
        ("s99297144", 50, 51, 70, ""),
        ("s89297130", 25, 51, 70, ""),
        ("s09297488", 50, 51, 104, ""),
    ]),
    ("enhet_bathroom_cupboard", "ENHET", "Tall bathroom cupboard", "bath", ["white","light blue"], "utility", [
        ("10623036", 30, 32.1, 180, ""),
        ("10623036", 30, 32.1, 180, "right hinge"),
    ]),
    ("stegesund_bathroom_shelves", "STEGESUND", "Bathroom shelves", "bath", ["light bamboo","bathroom","rack"], "utility", [
        ("20632021", 36, 28, 162, ""),
        ("50632010", 36, 28, 87, ""),
    ]),
    ("frosjon_bathroom_shelves", "FRÖSJÖN", "Metal bathroom shelves", "bath", ["black","bathroom","rack"], "utility", [
        ("30574902", 40, 35, 156, ""),
        ("70574900", 40, 35, 96, ""),
    ]),
    ("tisken_shower_basket", "TISKEN", "Shower basket", "bath", ["white","caddy","suction"], "utility", [
        ("40381253", 28, 17, 17, ""),
    ]),
    ("enudden_toilet_brush_stand", "ENUDDEN", "Toilet brush stand", "bath", ["white"], "utility", [
        ("30197260", 10, 10, 48, ""),
    ]),
    ("holass_lidded_waste_bin", "HÖLASS", "Lidded waste bin", "bath", ["black"], "utility", [
        ("00520500", 25, 20, 35, ""),
    ]),
    ("ekoln_pedal_bin", "EKOLN", "Pedal bin", "bath", ["beige","dark yellow"], "utility", [
        ("10623475", 17, 17, 26, ""),
    ]),
    ("slibb_laundry_basket", "SLIBB", "Laundry basket", "household", ["white","laundry","hamper"], "utility", [
        ("70612723", 54, 40, 25, ""),
    ]),
    # Batch 6
    ("nissafors_tier_trolley", "NISSAFORS", "Three tier trolley", "storage", ["beige","white","light green","black"], "dining", [
        ("40585801", 50.5, 30, 83, ""),
        ("40602985", 50.5, 19, 67, ""),
    ]),
    ("bekvam_block_trolley", "BEKVÄM", "Butcher block trolley", "kitchen", ["beech"], "dining", [
        ("70240351", 58, 50, 85, ""),
    ]),
    ("hornavan_slim_trolley", "HORNAVAN", "Slim trolley", "bath", ["white"], "dining", [
        ("70243873", 26, 48, 77, ""),
    ]),
    ("ovning_activity_trolley", "ÖVNING", "Activity trolley", "kids", ["white","grey-green"], "dining", [
        ("00517003", 54, 33, 70, ""),
    ]),
    ("ronninge_serving_trolley", "RÖNNINGE", "Serving trolley", "kitchen", ["birch"], "dining", [
        ("50507488", 78, 39, 75, ""),
    ]),
    ("trogen_child_step_stool", "TROGEN", "Child step stool", "kids", ["yellow","step","stool"], "dining", [
        ("80371520", 40, 38, 33, ""),
    ]),
    ("haddarp_four_way_stool", "HADDARP", "Four-way step stool", "household", ["orange","step ladder"], "dining", [
        ("20600708", 43.8, 43.8, 47, ""),
    ]),
    ("alhult_extending_table", "ÅLHULT", "Extending dining table", "table", ["black","brown","beige"], "dining", [
        ("20600789", 120, 80, 75, ""),
        ("20600789", 170, 80, 75, "extended"),
        ("50600783", 170, 80, 75, ""),
        ("50600783", 220, 80, 75, "extended"),
    ]),
    ("vihals_dining_table", "VIHALS", "Extendable dining table", "table", ["white"], "dining", [
        ("20589777", 120, 74, 75, ""),
        ("20589777", 180, 74, 75, "extended"),
    ]),
    ("alhult_dining_table", "ÅLHULT", "Dining table", "table", ["beige","brown","black"], "dining", [
        ("00597919", 120, 80, 75, ""),
    ]),
    ("hauga_drop_leaf_table", "HAUGA", "Drop leaf table", "table", ["white","birch veneer","grey"], "dining", [
        ("20586000", 55, 74, 75, ""),
        ("20586000", 82, 74, 75, "one leaf"),
        ("20586000", 109, 74, 75, "extended"),
    ]),
    ("justina_chair_pad", "JUSTINA", "Chair pad", "cushion", ["grey"], "dining", [
        ("30175003", 42, 40, 4, ""),
    ]),
    ("sandsberg_dining_chair", "SANDSBERG", "Dining chair", "seating", ["white","black","brown-beige","remmarn grey","beige"], "dining", [
        ("10605424", 39, 47, 77, ""),
    ]),
    ("tonstad_dining_chair", "TONSTAD", "Padded dining chair", "seating", ["oak effect","fridtuna light beige","off-white","brown oak effect","viarp beige","brown","bomstad golden-brown"], "dining", [
        ("80594035", 42, 48, 88, ""),
    ]),
    ("hauga_wooden_dining_chair", "HAUGA", "Wooden dining chair", "seating", ["white","grey"], "dining", [
        ("10576718", 40, 49, 87, ""),
    ]),
    ("stein_dining_chair", "STEIN", "Dining chair", "seating", ["transparent"], "dining", [
        ("50403669", 47, 54, 82, ""),
    ]),
    ("pinntorp_dining_chair", "PINNTORP", "Slatted dining chair", "seating", ["white stained","pine","light brown stained","blue stained"], "dining", [
        ("90635177", 42, 49, 90, ""),
    ]),
    ("stig_counter_chair", "STIG", "Counter chair", "seating", ["counter height black","black","counter height white","white"], "dining", [
        ("30498418", 40, 42, 90, ""),
    ]),
    ("skogsta_counter_chair", "SKOGSTA", "Wooden counter chair", "seating", ["counter height acacia"], "dining", [
        ("50620677", 41, 46, 91, ""),
    ]),
    ("rosentorp_counter_chair", "ROSENTORP", "Counter chair", "seating", ["counter height","white","black"], "dining", [
        ("50618194", 40, 45, 92, ""),
    ]),
    ("dalfred_bar_stool", "DALFRED", "Adjustable bar stool", "seating", ["black","birch"], "dining", [
        ("60155602", 50, 50, 63, ""),
        ("60155602", 50, 50, 74, "raised"),
    ]),
    ("ekbacken_laminate_worktop", "EKBACKEN", "Laminate worktop", "kitchen", ["brown walnut effect","laminate","white lively marble effect","light oak effect","white marble effect","black","grey-beige stone effect"], "dining", [
        ("90442980", 186, 63.5, 2.8, ""),
        ("10442984", 246, 63.5, 2.8, ""),
    ]),
    ("mockleryd_slim_worktop", "MÖCKLERYD", "Slim worktop", "kitchen", ["white","laminate"], "dining", [
        ("60582180", 123, 63.5, 2.2, ""),
    ]),
    ("jarstorp_kitchen_worktop", "JÄRSTORP", "Kitchen worktop", "kitchen", ["white","laminate","grey","beige"], "dining", [
        ("10589650", 186, 63.5, 2.8, ""),
        ("50589653", 246, 63.5, 2.8, ""),
    ]),
    ("pinnarp_veneered_worktop", "PINNARP", "Veneered worktop", "kitchen", ["ash","veneer","walnut"], "dining", [
        ("00372298", 186, 63.5, 3.8, ""),
        ("00372302", 246, 63.5, 3.8, ""),
    ]),
    # Batch 7
    ("hemnes_sideboard", "HEMNES", "Sideboard", "storage", ["white stain","light brown","grey-green","light brown stained"], "living", [
        ("70476259", 157, 47, 88, ""),
    ]),
    ("skruvby_sideboard", "SKRUVBY", "Sideboard", "storage", ["black-blue","white"], "living", [
        ("70568720", 120.1, 37.5, 89.9, ""),
    ]),
    ("kallax_cube_tv_bench", "KALLAX", "Cube TV bench", "media", ["white","white stained oak effect","black-brown"], "living", [
        ("70562087", 146.6, 39.2, 59.6, ""),
    ]),
    ("kallax_raised_tv_bench", "KALLAX", "Raised cube TV bench", "media", ["white","black-brown","white stained oak effect"], "living", [
        ("s99552177", 147, 39, 78, ""),
    ]),
    ("fjallbo_metal_tv_bench", "FJÄLLBO", "Metal TV bench", "media", ["black"], "living", [
        ("90339290", 150, 36, 54, ""),
        ("90501309", 100, 36, 54, ""),
        ("40579032", 198, 45, 54, ""),
    ]),
    ("brimnes_tv_drawer_unit", "BRIMNES", "TV drawer unit", "media", ["black","white"], "living", [
        ("70409873", 180, 41, 53, ""),
        ("50337698", 120, 41, 53, ""),
    ]),
    ("olserod_side_table", "OLSERÖD", "Convertible side table", "table", ["anthracite","birch effect dark yellow","dark grey"], "living", [
        ("20525356", 53, 50, 63, ""),
    ]),
    ("ammaryd_coffee_table", "ÄMMARYD", "Coffee table", "table", ["white","grey"], "living", [
        ("00609125", 98, 59, 45, ""),
    ]),
    ("torsjo_round_coffee_table", "TORSJÖ", "Round coffee table", "table", ["gold effect","glass"], "living", [
        ("50590406", 88, 88, 45, ""),
    ]),
    ("holmerud_open_side_table", "HOLMERUD", "Open side table", "table", ["oak effect","dark brown"], "living", [
        ("40541421", 80, 31, 52, ""),
    ]),
    ("torsjo_round_side_table", "TORSJÖ", "Round side table", "table", ["gold effect","glass"], "living", [
        ("60590415", 45, 45, 55, ""),
    ]),
    ("landskrona_tufted_sofa", "LANDSKRONA", "Tufted sofa", "sofa", ["gunnared dark grey","wood","gunnared light green","metal","djuparp dark blue","djuparp dark green"], "living", [
        ("s19270313", 204, 89, 78, ""),
        ("s09270281", 164, 89, 78, ""),
    ]),
    ("saltmyran_compact_sofa", "SALTMYRAN", "Compact sofa", "sofa", ["öreryd blue"], "living", [
        ("70618536", 147, 79, 77, ""),
        ("90618521", 187, 79, 77, ""),
    ]),
    ("gullvalla_low_arm_sofa", "GULLVALLA", "Low arm sofa", "sofa", ["silkeryd grey-green","silkeryd dark grey-beige"], "living", [
        ("60618513", 182, 83, 78, ""),
        ("80618507", 142, 83, 78, ""),
    ]),
    ("hyltarp_skirted_sofa", "HYLTARP", "Skirted sofa", "sofa", ["gransel natural","gransel grey-brown","tallmyra blue","gransel grey","hemmesta light beige","tallmyra dark green"], "living", [
        ("s19489613", 182, 93, 91, ""),
        ("s09489637", 232, 93, 91, ""),
    ]),
    ("valnas_wide_sofa", "VALNÄS", "Wide sofa", "sofa", ["knäbäck light beige","alhamn dark yellow-brown","alhamn dark grey-blue"], "living", [
        ("s69615322", 206, 94, 90, ""),
    ]),
    ("dyvlinge_lounge_chair", "DYVLINGE", "Swivel lounge chair", "seating", ["kelinge orange","kelinge black","kelinge green"], "living", [
        ("60581920", 63, 78, 67, ""),
    ]),
    ("kivik_storage_footstool", "KIVIK", "Storage footstool", "seating", ["tibbleby beige","grey","kelinge grey-turquoise","kelinge brown-red","somneryd light brown-beige","tresund anthracite","tallmyra medium grey"], "living", [
        ("s39440499", 90, 70, 43, ""),
    ]),
    ("kjuge_round_storage_stool", "KJUGE", "Hexagonal storage stool", "seating", ["knisa dark grey","vissle deep green","öreryd grey-beige"], "living", [
        ("50531902", 38, 38, 33, ""),
    ]),
    ("strandmon_footstool", "STRANDMON", "Storage footstool", "seating", ["nordvalla dark grey","talliden beige","brown","tibbleby yellow","tommaboda deep beige","sulviken blue","beige"], "living", [
        ("70621355", 60, 40, 44, ""),
    ]),
    ("alseda_woven_floor_stool", "ALSEDA", "Woven floor stool", "seating", ["banana fibre","natural","pouffe"], "living", [
        ("20033919", 60, 60, 18, ""),
    ]),
    ("glostad_padded_footstool", "GLOSTAD", "Padded footstool", "seating", ["knisa dark grey","footrest"], "living", [
        ("80595935", 68, 58, 41, ""),
    ]),
    ("tolkning_storage_stool", "TOLKNING", "Rattan storage stool", "seating", ["handmade rattan"], "living", [
        ("90512666", 50, 50, 41, ""),
    ]),
    ("lillesater_round_pouffe", "LILLESÄTER", "Round pouffe", "seating", ["axvall off-white","gunnared dark blue"], "living", [
        ("80619069", 65, 65, 32, ""),
    ]),
    ("bollsidan_laptop_table", "BOLLSIDAN", "Adjustable laptop table", "office", ["white"], "living", [
        ("30574370", 68, 36, 65, ""),
        ("30574370", 68, 36, 103, "raised"),
    ]),
    # Batch 8
    ("lohals_woven_doormat", "LOHALS", "Woven doormat", "deco", ["indoor","natural"], "study", [
        ("00556160", 90, 60, 1.3, ""),
    ]),
    ("kallax_cube_range_desk", "KALLAX", "Cube range desk", "office", ["white","black-brown","white stained","oak effect"], "study", [
        ("30582445", 111, 39, 77, ""),
    ]),
    ("torald_compact_desk", "TORALD", "Compact desk", "office", ["white"], "study", [
        ("90493955", 65, 40, 75, ""),
    ]),
    ("alefjall_padded_desk_chair", "ALEFJÄLL", "Padded desk chair", "office", ["grann golden-brown","grann beige"], "study", [
        ("00419984", 64, 64, 95, ""),
    ]),
    ("jarvfjallet_office_chair", "JÄRVFJÄLLET", "Mesh office chair", "office", ["glose black","grann white"], "study", [
        ("20510642", 68, 68, 140, ""),
    ]),
    ("friidrott_drawer_unit", "FRIIDROTT", "Mobile drawer unit", "office", ["white","filing","office"], "study", [
        ("60609071", 35, 40, 56, ""),
    ]),
    ("alex_office_cupboard", "ALEX", "Office cupboard", "office", ["dark grey","white stained","oak effect"], "study", [
        ("70588898", 36, 58, 70, ""),
        ("70588898", 36, 58, 70, "right hinge"),
    ]),
    ("lennart_wire_drawer_tower", "LENNART", "Wire drawer tower", "office", ["white"], "study", [
        ("30326177", 30, 34, 56, ""),
    ]),
    ("sundvik_wooden_play_table", "SUNDVIK", "Wooden play table", "kids", ["blue","white"], "study", [
        ("20628316", 76, 50, 50, ""),
    ]),
    ("reso_picnic_table", "RESÖ", "Picnic table", "kids", ["light brown stained","picnic","garden"], "study", [
        ("70228325", 92, 89, 49, ""),
    ]),
    ("trofast_toy_tray", "TROFAST", "Toy tray", "kids", ["white","pale pink","light blue","lilac","red","bright green"], "study", [
        ("50582072", 42, 30, 10, ""),
        ("40582100", 42, 30, 23, ""),
        ("30582087", 42, 30, 36, ""),
    ]),
    ("smagora_cot", "SMÅGÖRA", "Cot", "kids", ["white"], "study", [
        ("20461236", 75, 144, 79, ""),
    ]),
    ("mydal_pine_bunk_bed", "MYDAL", "Bunk bed", "kids", ["white","bunk","ladder"], "study", [
        ("20467629", 97, 206, 157, ""),
    ]),
    ("tarno_folding_garden_table", "TÄRNÖ", "Folding garden table", "outdoor", ["outdoor","black","light brown stained"], "study", [
        ("70095429", 55, 54, 70, ""),
        ("00469021", 100, 54, 71, ""),
    ]),
    ("tarno_folding_garden_chair", "TÄRNÖ", "Folding garden chair", "outdoor", ["outdoor","foldable black","light brown stained"], "study", [
        ("90095428", 39, 40, 79, ""),
    ]),
    ("nypon_tapered_planter", "NYPON", "Tapered planter", "plant", ["indoor","outdoor grey"], "study", [
        ("40395617", 14, 14, 12, ""),
        ("30395627", 22, 22, 20, ""),
        ("00395624", 26, 26, 24, ""),
    ]),
    ("brokspirea_round_planter", "BROKSPIREA", "Round planter", "plant", ["light green"], "study", [
        ("80586592", 11, 11, 10, ""),
        ("10586595", 15, 15, 13, ""),
        ("00626182", 23, 23, 21, ""),
    ]),
    ("storsegel_table_lamp", "STORSEGEL", "Table lamp", "lamp", ["ash","white"], "study", [
        ("30573573", 18, 18, 30, ""),
    ]),
    ("tokabo_mushroom_lamp", "TOKABO", "Mushroom lamp", "lamp", ["glass opal white"], "study", [
        ("60358015", 13, 13, 15, ""),
    ]),
    ("strog_woven_rug", "STRÖG", "Woven rug", "deco", ["flatwoven","natural"], "study", [
        ("70527051", 155, 220, 0.7, ""),
        ("10527049", 120, 180, 0.7, ""),
    ]),
    ("osterild_entrance_mat", "ÖSTERILD", "Entrance mat", "deco", ["indoor","dark grey"], "study", [
        ("30495207", 90, 60, 0.7, ""),
        ("40511117", 60, 40, 0.7, ""),
    ]),
    ("symfonisk_frame_speaker", "SYMFONISK", "Picture frame speaker", "media", ["black","white"], "study", [
        ("20487316", 41, 6, 57, ""),
        ("20487316", 57, 6, 41, "turned"),
    ]),
    ("symfonisk_speaker_lamp", "SYMFONISK", "Floor speaker lamp", "lamp", ["bamboo"], "study", [
        ("20528289", 37, 37, 136, ""),
    ]),
    # Batch 9
    ("detolf_showcase", "DETOLF", "Glass display tower", "storage", ["black-brown","white"], "archive", [
        ("10119206", 43, 37, 163, ""),
        ("10119206", 43, 37, 163, "right hinge"),
    ]),
    ("gnedby_cd_shelves", "GNEDBY", "CD tower", "storage", ["white"], "archive", [
        ("40277143", 20, 17, 202, ""),
    ]),
    ("symfonisk_wifi_speaker", "SYMFONISK", "Bookshelf speaker", "media", ["black","white"], "archive", [
        ("30506593", 10, 15, 31, ""),
        ("30506593", 31, 15, 10, "horizontal"),
    ]),
    ("karlstad_square_sofa", "KARLSTAD", "Square arm sofa", "sofa", ["white","grey"], "archive", [
        ("79840495", 165, 94, 80, ""),
        ("89840536", 205, 93, 80, ""),
    ]),
    ("beddinge_foldout", "BEDDINGE", "Folding sofa bed", "sofa", ["red","grey"], "archive", [
        ("59817052", 200, 104, 91, ""),
    ]),
    ("norsborg_pocket_sofa", "NORSBORG", "Pocket arm sofa", "sofa", ["beige","green","grey"], "archive", [
        ("two", 153, 88, 85, ""),
        ("three", 213, 88, 85, ""),
    ]),
    ("norsborg_chaise", "NORSBORG", "Chaise longue", "sofa", ["beige","green","grey"], "archive", [
        ("single", 110, 157, 85, ""),
    ]),
    ("norsborg_corner_sofa", "NORSBORG", "Sofa with chaise", "sofa", ["beige","green","grey"], "archive", [
        ("three", 231, 157, 85, "left"),
        ("three", 231, 157, 85, "right"),
        ("four", 293, 157, 85, "left"),
        ("four", 293, 157, 85, "right"),
        ("twin", 309, 157, 85, "double"),
    ]),
    ("godmorgon_washstand", "GODMORGON", "Floating drawer unit", "bath", ["white","dark grey","grey-green"], "archive", [
        ("00324660", 40, 47, 58, ""),
        ("40281102", 60, 47, 58, ""),
        ("00281104", 80, 47, 58, ""),
        ("00344106", 100, 47, 58, ""),
        ("10482753", 60, 27, 29, ""),
        ("40482756", 80, 27, 29, ""),
    ]),
    ("godmorgon_open_unit", "GODMORGON", "Open bathroom shelf", "bath", ["brown ash","dark grey"], "archive", [
        ("20481215", 20, 45, 29, ""),
        ("50481214", 20, 45, 58, ""),
    ]),
    ("godmorgon_wall_cupboard", "GODMORGON", "Wall cupboard", "bath", ["white"], "archive", [
        ("40281098", 40, 14, 96, ""),
        ("40281098", 40, 14, 96, "right hinge"),
    ]),
    ("godmorgon_tall_cupboard", "GODMORGON", "Tall bathroom cupboard", "bath", ["white"], "archive", [
        ("00344069", 40, 32, 192, ""),
        ("00344069", 40, 32, 192, "right hinge"),
    ]),
    ("godmorgon_mirror_cabinet", "GODMORGON", "Mirror cupboard", "bath", ["white"], "archive", [
        ("10230227", 40, 14, 96, ""),
        ("10230227", 40, 14, 96, "right hinge"),
        ("10218999", 60, 14, 96, ""),
        ("10304355", 80, 14, 96, ""),
        ("60304353", 100, 14, 96, ""),
    ]),
    ("odensvik_inset_sink", "ODENSVIK", "Inset washbasin", "bath", ["white"], "archive", [
        ("00438794", 43, 49, 6, ""),
        ("50195552", 63, 49, 6, ""),
        ("40180805", 83, 49, 6, ""),
        ("00193937", 103, 49, 6, ""),
        ("00135612", 103, 49, 6, "double"),
    ]),
    ("braviken_washbasin", "BRÅVIKEN", "Wide rim washbasin", "bath", ["white"], "archive", [
        ("30195548", 61, 49, 10, ""),
        ("90180799", 80, 48, 10, ""),
        ("30135446", 100, 48, 10, ""),
    ]),
    ("tornviken_counter_sink", "TÖRNVIKEN", "Round washbasin", "bath", ["white"], "archive", [
        ("90291518", 45, 45, 14, ""),
    ]),
    ("horvik_counter_sink", "HÖRVIK", "Rectangular washbasin", "bath", ["white","rounded corners"], "archive", [
        ("30358936", 45, 32, 12, ""),
    ]),
    ("kattevik_counter_sink", "KATTEVIK", "Deep washbasin", "bath", ["white"], "archive", [
        ("30358941", 40, 40, 15, ""),
    ]),
    ("tolken_vanity_top", "TOLKEN", "Vanity top", "bath", ["white","bamboo"], "archive", [
        ("60324879", 42, 49, 2, ""),
        ("30371264", 102, 49, 2, ""),
    ]),
    ("stuva_open_frame", "STUVA", "Open storage frame", "kids", ["white"], "archive", [
        ("20165165", 60, 50, 192, ""),
        ("40165169", 60, 50, 128, ""),
        ("20165170", 60, 50, 64, ""),
        ("70165163", 60, 30, 64, ""),
        ("20165170", 60, 50, 64, "wall"),
        ("70165163", 60, 30, 64, "wall"),
    ]),
    ("stuva_play_bench", "STUVA", "Play bench", "kids", ["white"], "archive", [
        ("80165153", 90, 50, 50, ""),
    ]),
    ("stuva_wardrobe", "STUVA", "Children's wardrobe", "kids", ["white"], "archive", [
        ("s19252979", 60, 50, 192, ""),
        ("s29252790", 60, 50, 128, ""),
    ]),
    ("stuva_toy_bench", "STUVA", "Toy chest bench", "kids", ["white"], "archive", [
        ("s39252638", 90, 50, 50, ""),
    ]),
    ("hemmahos_bench_pad", "HEMMAHOS", "Bench pad", "cushion", ["black","white"], "archive", [
        ("80332369", 90, 49, 3, ""),
    ]),
    ("algot_wire_basket", "ALGOT", "Wire basket", "storage", ["white"], "archive", [
        ("90218518", 60, 38, 14, ""),
        ("70218519", 60, 38, 29, ""),
    ]),
    # Batch 10
    ("kolon_floor_pad", "KOLON", "Chair floor protector", "deco", ["transparent","clear"], "furniture", [
        ("44881100", 120, 100, 0.2, ""),
    ]),
    ("lommarp_glass_cabinet", "LOMMARP", "Glass door cabinet", "storage", ["dark blue-green"], "furniture", [
        ("40383737", 86, 49, 199, ""),
    ]),
    ("lommarp_low_cabinet", "LOMMARP", "Low cabinet", "storage", ["dark blue-green","light beige"], "furniture", [
        ("80415468", 102, 50, 101, ""),
    ]),
    ("brogrund_touch_bin", "BROGRUND", "Touch lid bin", "bath", ["stainless steel"], "furniture", [
        ("70433364", 21, 14, 27, ""),
    ]),
    ("nordviken_bar_chair", "NORDVIKEN", "Counter chair", "seating", ["counter height","white","black"], "furniture", [
        ("60424690", 40, 45, 88, ""),
    ]),
    ("bergmund_bar_chair", "BERGMUND", "Padded counter chair", "seating", ["counter height black","tibbleby light beige","gunnared medium grey","counter height oak effect","counter height white"], "furniture", [
        ("s89640537", 45, 48, 97, ""),
    ]),
    ("gronsta_counter_stool", "GRÖNSTA", "Low back counter stool", "seating", ["counter height white","indoor","outdoor"], "furniture", [
        ("30554635", 45, 44, 76, ""),
    ]),
    ("jattebo_single_seat", "JÄTTEBO", "Storage seat module", "sofa", ["samsala dark yellow-green"], "furniture", [
        ("s39471481", 70, 95, 71, ""),
    ]),
    ("lagkapten_desk_top", "LAGKAPTEN", "Desk top", "office", ["white"], "furniture", [
        ("10460666", 120, 60, 3.4, ""),
        ("40460815", 140, 60, 3.4, ""),
        ("30460830", 200, 60, 3.4, ""),
    ]),
    ("hattefjall_desk_chair", "HATTEFJÄLL", "High back desk chair", "office", ["gunnared beige","white","gunnared light green","gunnared medium grey","gunnared dark grey","black"], "furniture", [
        ("20598159", 68, 68, 114, ""),
    ]),
    ("kritter_low_table", "KRITTER", "Play table", "kids", ["white"], "furniture", [
        ("40153859", 59, 50, 50, ""),
    ]),
    ("kritter_bed", "KRITTER", "Junior bed", "kids", ["white"], "furniture", [
        ("s69185435", 75, 165, 68, ""),
    ]),
    ("tanebro_side_table", "TÅNEBRO", "Round patio table", "outdoor", ["indoor","outdoor","light grey-beige","light pink","pale yellow","anthracite"], "furniture", [
        ("60554988", 46, 46, 60.5, ""),
    ]),
    ("fejan_cafe_table", "FEJAN", "Folding cafe table", "outdoor", ["outdoor","white"], "furniture", [
        ("40469019", 50, 44, 71, ""),
    ]),
    ("fejan_chair", "FEJAN", "Folding chair", "outdoor", ["outdoor","foldable white"], "furniture", [
        ("10255307", 44, 42, 89, ""),
    ]),
    ("gronsta_chair", "GRÖNSTA", "Garden chair", "outdoor", ["indoor","outdoor white","outdoor grey","dark brown","wood","outdoor grey-turquoise"], "furniture", [
        ("70519763", 54, 48, 79, ""),
    ]),
    ("gronsta_armchair", "GRÖNSTA", "Garden armchair", "outdoor", ["indoor","outdoor","white"], "furniture", [
        ("90557886", 59, 49, 78, ""),
    ]),
    ("sindal_door_mat", "SINDAL", "Fibre doormat", "deco", ["natural"], "furniture", [
        ("80047635", 80, 50, 1.2, ""),
    ]),
    ("trampa_door_mat", "TRAMPA", "Coir mat", "deco", ["natural"], "furniture", [
        ("40399045", 60, 40, 1.6, ""),
    ]),
    ("moppe_mini_chest", "MOPPE", "Desktop drawers", "office", ["birch plywood"], "furniture", [
        ("40216357", 42, 18, 32, ""),
        ("90623141", 31, 18, 32, ""),
    ]),
    ("vattenkar_monitor_riser", "VATTENKAR", "Monitor riser", "office", ["birch"], "furniture", [
        ("80541565", 52, 26, 14, ""),
    ]),
    ("vattenkar_shelf", "VATTENKAR", "Desk shelf", "office", ["white","black"], "furniture", [
        ("20541568", 49, 15, 36, ""),
    ]),
    ("satsumas_plant_bench", "SATSUMAS", "Tiered plant bench", "plant", ["bamboo","white"], "furniture", [
        ("90258156", 84, 28, 70, ""),
    ]),
    ("florsjon_waste_bin", "FLORSJÖN", "Bathroom bin", "bath", ["beige"], "furniture", [
        ("60604865", 20, 16, 24, ""),
    ]),
    ("gonatt_cot", "GONATT", "Cot with drawer", "kids", ["white"], "furniture", [
        ("90467089", 143, 75, 112, ""),
    ]),
    # Batch 11
    ("sandkorsbar_pot", "SANDKÖRSBÄR", "Planter", "plant", ["indoor","outdoor","beige"], "decor", [
        ("90621825", 15, 15, 12, ""),
    ]),
    ("honungspalm_pot", "HONUNGSPALM", "Plant pot", "plant", ["indoor","outdoor","green"], "decor", [
        ("40641345", 22, 22, 21, ""),
        ("90641343", 14, 14, 13, ""),
    ]),
    ("gradvis_pot", "GRADVIS", "Fluted pot", "plant", ["indoor","outdoor black","grey"], "decor", [
        ("50494792", 13, 13, 13, ""),
        ("60414078", 13, 13, 12, ""),
    ]),
    ("chilistran_planter", "CHILISTRÅN", "Hanging planter", "plant", ["indoor","outdoor white"], "decor", [
        ("70492264", 17, 17, 97, ""),
    ]),
    ("kvastspirea_pot", "KVASTSPIREA", "Plant pot", "plant", ["indoor","outdoor","off-white"], "decor", [
        ("20611028", 15, 15, 13, ""),
    ]),
    ("bintje_pot", "BINTJE", "Zinc pot", "plant", ["galvanised"], "decor", [
        ("80334127", 11, 11, 10, ""),
    ]),
    ("daidai_pot", "DAIDAI", "Metal pot", "plant", ["brass-colour"], "decor", [
        ("70359401", 11, 11, 9, ""),
    ]),
    ("glaciarbjorn_pot", "GLACIÄRBJÖRN", "Textured planter", "plant", ["white"], "decor", [
        ("50632816", 12, 12, 10, ""),
        ("70632815", 14, 14, 13, ""),
    ]),
    ("broktrast_pot", "BROKTRAST", "Plant pot", "plant", ["indoor","outdoor","dark grey"], "decor", [
        ("70635395", 11, 11, 9, ""),
    ]),
    ("karaff_carafe", "KARAFF", "Glass carafe", "vase", ["clear glass"], "decor", [
        ("00342975", 10.5, 10.5, 20, ""),
    ]),
    ("grasparv_vase", "GRÅSPARV", "Bud vase", "vase", ["clear glass"], "decor", [
        ("20639782", 10, 10, 10, ""),
    ]),
    ("pomp_lantern_vase", "POMP", "Lantern vase", "vase", ["clear glass"], "decor", [
        ("80326537", 14, 14, 18, ""),
    ]),
    ("frovaxt_vase", "FRÖVÄXT", "Face vase", "vase", ["pink"], "decor", [
        ("60637738", 5, 5, 10, ""),
        ("60591919", 10, 10, 20, ""),
    ]),
    ("kallarhals_vase", "KÄLLARHALS", "Tall vase", "vase", ["orange"], "decor", [
        ("50583712", 11, 11, 26, ""),
    ]),
    ("tarnaby_table_lamp", "TÄRNABY", "Lantern table lamp", "lamp", ["dimmable anthracite","dimmable beige","dimmable dark yellow"], "decor", [
        ("20323891", 15, 15, 25, ""),
    ]),
    ("vidja_floor_light", "VIDJA", "Column floor lamp", "lamp", ["white"], "decor", [
        ("80309203", 19, 19, 138, ""),
    ]),
    ("barlast_ceiling_wall", "BARLAST", "Flush light", "lamp", ["white"], "decor", [
        ("90526003", 25, 25, 6.7, ""),
        ("90526003", 25, 6.7, 25, "wall"),
    ]),
    ("trubbrufse_ceiling", "TRUBBRUFSE", "Ceiling light", "lamp", ["sedge"], "decor", [
        ("90601337", 45, 45, 15, ""),
    ]),
    ("karrnocka_ceiling", "KÄRRNOCKA", "Ceiling lamp", "lamp", ["white"], "decor", [
        ("50599402", 37, 37, 13, ""),
    ]),
    ("hamnfyr_ceiling", "HAMNFYR", "Ceiling light", "lamp", ["white"], "decor", [
        ("40573539", 14, 14, 24, ""),
    ]),
    ("stoftmoln_ceiling_wall", "STOFTMOLN", "Smart flush light", "lamp", ["smart wireless dimmable","warm white white"], "decor", [
        ("50517798", 24, 24, 6, ""),
        ("50517798", 24, 6, 24, "wall"),
    ]),
    ("frihult_ceiling_wall", "FRIHULT", "Globe light", "lamp", ["stainless steel colour"], "decor", [
        ("20431560", 16, 16, 19, ""),
        ("20431560", 16, 19, 16, "wall"),
    ]),
    ("guldbraxen_lantern", "GULDBRAXEN", "Candle lantern", "candle", ["indoor","outdoor","pale grey-green"], "decor", [
        ("10639805", 11, 11, 21, ""),
        ("70639807", 20, 20, 40, ""),
    ]),
    ("langnabb_plant_stand", "LÅNGNÄBB", "Plant stand", "plant", ["indoor","outdoor","white"], "decor", [
        ("10621725", 18, 18, 26, ""),
    ]),
    ("daksjus_plant_stand", "DAKSJUS", "Plant stand", "plant", ["bamboo"], "decor", [
        ("10567021", 23, 23, 21, ""),
        ("70567018", 39, 39, 60, ""),
    ]),
]
