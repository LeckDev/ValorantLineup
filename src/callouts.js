// Noms de zones utilisés par les joueurs, avec leur position sur la map (1024, avant rotation). Les positions de l'API débordent souvent de la map.
// Clé : zone de l'API (« superRegionName/regionName ») ; null : nom que personne n'utilise, non affiché. Une zone absente garde le nom et la position de l'API.
const CALLOUTS = {
  // Abyss
  '224b0a95-48b9-f703-1bd8-67aca101a61f': {
    'A/Site': ['A', 425, 100], 'B/Site': ['B', 384, 940], 'A/Bridge': ['Bridge', 520, 42], 'A/Link': ['A Link', 309, 280],
    'A/Lobby': ['A Lobby', 794, 242], 'A/Main': ['A Main', 649, 197], 'Attacker Side/Spawn': ['T Spawn', 923, 433], 'A/Tower': ['A Tower', 502, 261],
    'Mid/Bend': ['Bend', 601, 653], 'B/Link': ['B Link', 317, 678], 'B/Lobby': ['B Lobby', 846, 815], 'B/Main': ['B Main', 638, 881],
    'B/Nest': ['Nest', 690, 925], 'Mid/Bottom': ['Bottom Mid', 560, 551], 'Mid/Catwalk': ['Catwalk', 514, 450], 'B/Danger': ['Danger', 570, 966],
    'Defender Side/Spawn': ['CT Spawn', 74, 433], 'Mid/Library': ['Library', 462, 539], 'A/Secret': ['Secret', 196, 196], 'A/Security': ['Security', 265, 106],
    'Mid/Top': ['Top Mid', 315, 448], 'B/Tower': ['B Tower', 299, 829], 'A/Vent': ['Vent', 485, 371]
  },
  // Ascent
  '7eaecc1b-4337-bbf6-6ab9-04b8f06b3319': {
    'A/Site': ['A', 319, 153], 'B/Site': ['B', 278, 813], 'A/Tree': ['Tree', 408, 302], 'A/Lobby': ['A Lobby', 617, 265],
    'A/Main': ['A Main', 496, 206], 'A/Window': ['A Window', 247, 278], 'Attacker Side/Spawn': ['T Spawn', 837, 583], 'B/Lobby': ['B Lobby', 752, 664],
    'B/Main': ['B Main', 415, 729], 'B/Boat House': ['Boathouse', 277, 899], 'Mid/Bottom': ['Bottom Mid', 407, 507], 'Mid/Catwalk': ['Cat', 538, 421],
    'Mid/Cubby': ['Cubby', 466, 344], 'Defender Side/Spawn': ['CT Spawn', 135, 444], 'A/Garden': ['Garden', 292, 317], 'Mid/Market': ['Market', 306, 509],
    'Mid/Courtyard': ['Courtyard', 505, 499], 'Mid/Link': ['B Link', 527, 632], 'Mid/Pizza': ['Pizza', 313, 461], 'A/Rafters': ['Heaven', 245, 148],
    'Mid/Top': ['Top Mid', 681, 390], 'A/Wine': ['Wine', 497, 69]
  },
  // Bind
  '2c9d57ec-4431-9c5e-2939-8f9ef6dd5cba': {
    'A/Site': ['A', 743, 335], 'B/Site': ['B', 299, 279], 'A/Exit': ['A Exit', 940, 535], 'A/Link': ['A Link', 527, 606],
    'A/Lobby': ['A Lobby', 782, 621], 'A/Short': ['A Short', 630, 523], 'A/Teleporter': ['A TP', 635, 421], 'Attacker Side/Spawn': ['T Spawn', 610, 966],
    'B/Exit': ['B Exit', 484, 452], 'B/Hall': ['B Hall', 292, 206], 'B/Link': ['B Link', 432, 606], 'B/Fountain': ['Fountain', 265, 644],
    'B/Long': ['B Long', 197, 528], 'B/Short': ['B Short', 406, 542], 'B/Teleporter': ['B TP', 160, 445], 'B/Window': ['Hookah', 330, 458],
    'A/Bath': ['Showers', 860, 441], 'Attacker Side/Cave': ['Cave', 606, 754], 'A/Cubby': ['Cubby', 619, 471], 'Defender Side/Spawn': ['CT Spawn', 529, 106],
    'B/Elbow': ['Elbow', 168, 319], 'B/Garden': ['Garden', 253, 438], 'A/Lamps': ['Lamps', 608, 341], 'A/Tower': ['Heaven', 745, 213]
  },
  // Breeze
  '2fb9a4fd-47b8-4e7d-a969-74b4046ebd53': {
    'B/Site': ['B', 142, 293], 'A/Site': ['A', 912, 460], 'Mid/Hall': ['Hall', 650, 600], 'A/Bridge': ['Bridge', 729, 251],
    'Defender Side/Spawn': ['CT Spawn', 590, 120], 'Defender Side/Arches': ['Arches', 378, 125], 'Mid/Wood Doors': ['Double Doors', 650, 470], 'Mid/Pillar': ['Pillar', 510, 554],
    'Mid/Top': ['Top Mid', 455, 375], 'Mid/Nest': ['Nest', 496, 233], 'B/Window': ['B Window', 190, 665], 'B/Main': ['B Main', 139, 546],
    'B/Elbow': ['Elbow', 250, 523], 'B/Tunnel': ['B Tunnel', 345, 412], 'A/Ramp': ['A Ramp', 670, 348], 'B/Back': ['B Back', 70, 312],
    'B/Wall': ['Wall', 261, 240], 'Mid/Cannon': ['Cannon', 344, 645], 'Mid/Bottom': ['Bottom Mid', 490, 690], 'A/Lobby': ['A Lobby', 690, 795],
    'A/Shop': ['Shop', 802, 657], 'A/Pyramids': ['Pyramids', 807, 478], 'Attacker Side/Spawn': ['T Spawn', 444, 894]
  },
  // Corrode
  '1c18ab1f-420d-0d8b-71d0-77ad3c439115': {
    'A/Site': ['A', 409, 197], 'B/Site': ['B', 410, 785], 'A/Crane': ['Crane', 303, 212], 'A/Elbow': ['A Elbow', 390, 112],
    'A/Link': ['A Link', 461, 384], 'A/Lobby': ['A Lobby', 723, 306], 'A/Main': ['A Main', 623, 234], 'A/Pocket': ['Pocket', 481, 112],
    'Attacker Side/Spawn': ['T Spawn', 946, 514], 'A/Yard': ['Yard', 481, 201], 'B/Arch': ['Arch', 200, 733], 'B/Elbow': ['B Elbow', 283, 896],
    'B/Link': ['B Link', 408, 605], 'B/Lobby': ['B Lobby', 712, 690], 'B/Main': ['B Main', 610, 717], 'Mid/Bottom': ['Bottom Mid', 551, 502],
    'B/Tower': ['B Tower', 303, 757], 'Defender Side/Spawn': ['CT Spawn', 127, 511], 'Mid/Stairs': ['Stairs', 467, 529], 'Mid/Window': ['Window', 320, 502],
    'Mid/Top': ['Top Mid', 384, 518]
  },
  // Fracture
  'b529448b-4d60-346e-e89e-00a4c527a405': {
    'B/Site': ['B', 101, 534], 'A/Site': ['A', 896, 517], 'Attacker Side/Bridge': ['T Bridge', 510, 129], 'B/Bench': ['Bench', 339, 267],
    'B/Arcade': ['Arcade', 237, 370], 'B/Tower': ['B Tower', 114, 452], 'B/Generator': ['Generator', 300, 516], 'B/Link': ['B Link', 351, 449],
    'B/Canteen': ['Canteen', 320, 616], 'A/Link': ['A Link', 686, 510], 'Defender Side/Spawn': ['CT Spawn', 516, 452], 'B/Main': ['B Main', 144, 707],
    'B/Tree': ['Tree', 242, 787], 'B/Tunnel': ['B Tunnel', 246, 592], 'A/Hall': ['A Hall', 735, 779], 'A/Door': ['A Door', 725, 723],
    'A/Rope': ['Rope', 654, 653], 'A/Main': ['A Main', 846, 714], 'A/Drop': ['A Drop', 796, 440], 'A/Dish': ['Dish', 684, 278],
    'A/Gate': ['Gate', 695, 148], 'Attacker Side/Spawn': ['T Spawn', 495, 837]
  },
  // Haven
  '2bee0dc9-4ffe-519b-1cbd-7fbe763a6047': {
    'A/Site': ['A', 385, 144], 'B/Site': ['B', 403, 512], 'C/Site': ['C', 365, 861], 'A/Garden': ['Garden', 760, 420],
    'A/Link': ['A Link', 297, 326], 'A/Lobby': ['A Lobby', 639, 394], 'A/Long': ['A Long', 590, 181], 'A/Sewer': ['A Short', 512, 393],
    'Attacker Side/Spawn': ['T Spawn', 917, 524], 'B/Back': ['B Back', 301, 507], 'C/Link': ['C Link', 351, 665], 'C/Lobby': ['C Lobby', 746, 757],
    'C/Long': ['C Long', 712, 857], 'C/Garage': ['Garage', 505, 644], 'C/Window': ['C Window', 429, 659], 'C/Cubby': ['Cubby', 616, 824],
    'Defender Side/Spawn': ['CT Spawn', 143, 432], 'Mid/Doors': ['Doors', 639, 647], 'Mid/Courtyard': ['Courtyard', 604, 518], 'Mid/Window': ['Window', 692, 508],
    'A/Tower': ['Heaven', 315, 142]
  },
  // Icebox
  'e2ad5c54-4114-a870-9641-8ea21279579a': {
    'B/Snow Pile': null, 'B/Fence': null, 'A/Site': ['A', 746, 826], 'B/Site': ['B', 629, 221],
    'B/Garage': ['Garage', 375, 404], 'A/Belt': ['Belt', 409, 843], 'A/Nest': ['Nest', 538, 802], 'A/Pipes': ['Pipes', 504, 765],
    'A/Rafters': ['Rafters', 785, 788], 'A/Screen': ['Screen', 716, 688], 'Attacker Side/Spawn': ['T Spawn', 143, 601], 'B/Yellow': ['Yellow', 469, 161],
    'B/Back': ['B Back', 786, 293], 'B/Cubby': ['Cubby', 402, 229], 'B/Green': ['Green', 420, 345], 'B/Hall': ['B Hall', 696, 290],
    'B/Hut': ['Hut', 796, 417], 'B/Kitchen': ['Kitchen', 722, 476], 'B/Orange': ['Orange', 597, 359], 'B/Snowman': ['Snowman', 763, 146],
    'B/Tube': ['Tube', 565, 482], 'Defender Side/Spawn': ['CT Spawn', 993, 588], 'Mid/Blue': ['Blue', 543, 520], 'Mid/Boiler': ['Boiler', 687, 558],
    'Mid/Pallet': ['Pallet', 602, 640]
  },
  // Lotus
  '2fe4ed3a-450a-948b-6d6b-e89a78e680a9': {
    'A/Site': ['A', 904, 300], 'B/Site': ['B', 480, 440], 'C/Site': ['C', 119, 474], 'A/Top': ['A Top', 838, 248],
    'A/Drop': ['A Drop', 915, 238], 'A/Hut': ['Hut', 879, 384], 'A/Tree': ['Tree', 875, 486], 'A/Door': ['A Door', 849, 526],
    'A/Main': ['A Main', 772, 550], 'A/Rubble': ['Rubble', 828, 615], 'A/Root': ['Root', 709, 615], 'A/Lobby': ['A Lobby', 682, 742],
    'C/Lobby': ['C Lobby', 300, 768], 'B/Pillars': ['Pillars', 515, 677], 'B/Main': ['B Main', 445, 590], 'C/Door': ['C Door', 378, 579],
    'A/Link': ['A Link', 629, 473], 'B/Upper': ['B Upper', 578, 373], 'C/Waterfall': ['Waterfall', 313, 453], 'C/Link': ['C Link', 364, 387],
    'A/Stairs': ['Stairs', 759, 334], 'C/Mound': ['Mound', 278, 657], 'C/Main': ['C Main', 234, 548], 'C/Bend': ['Bend', 76, 523],
    'C/Hall': ['C Hall', 151, 357], 'C/Gravel': ['Gravel', 337, 281], 'Defender Side/Spawn': ['CT Spawn', 603, 223], 'Attacker Side/Spawn': ['T Spawn', 523, 836]
  },
  // Pearl
  'fd267378-4d1d-484f-ff52-77821ed10dc2': {
    'A/Site': ['A', 869, 322], 'B/Site': ['B', 190, 410], 'B/Hall': ['B Hall', 72, 367], 'Mid/Doors': ['Doors', 568, 595],
    'Mid/Connector': ['Connector', 627, 446], 'Defender Side/Water': ['Water', 579, 345], 'Defender Side/Spawn': ['CT Spawn', 584, 89], 'A/Flowers': ['Flowers', 712, 173],
    'A/Secret': ['Secret', 818, 128], 'A/Dugout': ['Dugout', 929, 278], 'Defender Side/Records': ['Records', 434, 267], 'Mid/Top': ['Top Mid', 568, 813],
    'B/Tunnel': ['B Tunnel', 345, 323], 'B/Tower': ['B Tower', 283, 420], 'A/Main': ['A Main', 913, 531], 'A/Restaurant': ['Restaurant', 757, 679],
    'B/Link': ['B Link', 345, 534], 'A/Art': ['Art', 696, 545], 'A/Link': ['A Link', 779, 367], 'Mid/Plaza': ['Plaza', 545, 668],
    'Mid/Shops': ['Shops', 412, 757], 'B/Club': ['Club', 312, 846], 'B/Ramp': ['B Ramp', 200, 744], 'B/Main': ['B Main', 89, 634],
    'B/Screen': ['Screen', 93, 438], 'Attacker Side/Spawn': ['T Spawn', 545, 913]
  },
  // Split
  'd960549e-485c-e861-8d71-aa9d1aed12a2': {
    'A/Site': ['A', 335, 96], 'B/Site': ['B', 329, 840], 'A/Back': ['A Back', 232, 131], 'A/Lobby': ['A Lobby', 666, 170],
    'A/Main': ['A Main', 504, 213], 'A/Rafters': ['A Heaven', 363, 247], 'A/Ramps': ['Ramps', 483, 368], 'A/Screens': ['Screens', 154, 263],
    'A/Sewer': ['Sewer', 673, 326], 'A/Tower': ['A Tower', 323, 344], 'Attacker Side/Spawn': ['T Spawn', 867, 562], 'B/Alley': ['Alley', 218, 807],
    'B/Back': ['B Back', 270, 962], 'B/Link': ['B Link', 673, 720], 'B/Garage': ['B Main', 555, 889], 'B/Rafters': ['B Heaven', 396, 765],
    'B/Stairs': ['Stairs', 346, 633], 'B/Tower': ['B Tower', 440, 701], 'B/Lobby': ['B Lobby', 704, 816], 'Defender Side/Spawn': ['CT Spawn', 146, 543],
    'Mid/Bottom': ['Bottom Mid', 631, 561], 'Mid/Mail': ['Mail', 478, 622], 'Mid/Top': ['Top Mid', 495, 553], 'Mid/Vent': ['Vents', 436, 462]
  },
  // Summit
  '756da597-416b-c0f2-f47b-afbdf28670bc': {
    'A/Site': ['A', 941, 451], 'B/Site': ['B', 135, 309], 'Mid/Bottom': ['Bottom Mid', 496, 426], 'Mid/Top': ['Top Mid', 550, 693],
    'A/Lobby': ['A Lobby', 711, 771], 'A/Main': ['A Main', 714, 580], 'A/Garden': ['Garden', 811, 413], 'A/Art': ['Art', 811, 271],
    'A/Cave': ['Cave', 980, 271], 'A/Hall': ['A Hall', 715, 271], 'A/Link': ['A Link', 667, 369], 'B/Lobby': ['B Lobby', 256, 679],
    'Defender Side/Spawn': ['CT Spawn', 523, 75], 'Mid/Window': ['Window', 496, 334], 'B/Gym': ['Gym', 287, 194], 'B/Trophy': ['Trophy', 337, 296],
    'B/Tower': ['B Tower', 160, 221], 'B/Drop': ['B Drop', 67, 265], 'B/Link': ['B Link', 335, 426], 'Mid/Fountain': ['Fountain', 523, 567],
    'Mid/Bend': ['Bend', 651, 505], 'Mid/Tiles': ['Tiles', 374, 621], 'B/Main': ['B Main', 191, 503], 'Attacker Side/Spawn': ['T Spawn', 502, 940]
  },
  // Sunset
  '92584fbe-486a-b1b2-9faa-39b0f486b498': {
    'B/Site': ['B', 134, 425], 'A/Site': ['A', 840, 384], 'B/Boba': ['Boba', 173, 295], 'Mid/Tiles': ['Tiles', 607, 640],
    'B/Market': ['Market', 317, 473], 'B/Main': ['B Main', 128, 640], 'B/Lobby': ['B Lobby', 373, 762], 'Mid/Bottom': ['Bottom Mid', 417, 623],
    'Mid/Courtyard': ['Courtyard', 479, 513], 'A/Lobby': ['A Lobby', 768, 629], 'A/Main': ['A Main', 768, 506], 'A/Link': ['A Link', 715, 345],
    'A/Elbow': ['Elbow', 946, 490], 'A/Alley': ['Alley', 846, 206], 'Defender Side/Spawn': ['CT Spawn', 512, 106], 'Mid/Top': ['Top Mid', 423, 312],
    'Attacker Side/Spawn': ['T Spawn', 551, 946]
  }
};
