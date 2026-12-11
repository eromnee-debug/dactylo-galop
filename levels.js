/**
 * Dactylo Galop - Lot 4
 * Catalogue structuré des niveaux progressifs (Niveaux 0 à 12)
 * adaptés au clavier AZERTY Belge (Belgian Period).
 */
(() => {
  "use strict";

  const LEVELS = [
    {
      id: 0,
      title: "Mains sous la boîte",
      category: "Sas d'installation",
      isSetupStep: true,
      instruction: "Pose tes doigts sur Q S D F (gauche) et J K L M (droite), puis appuie sur Espace avec le pouce.",
      phrases: [" "],
      tip: "Glisse tes mains sous la boîte : tes index doivent sentir les petits ergots en relief sur F et J. Garde tes poignets souples !",
      goal: { minAccuracy: 100, minWpm: 0, label: "Posture prête • Appuie sur Espace" }
    },
    {
      id: 1,
      title: "Premiers repères : F, J, D, K, S, L, Q, M",
      category: "Rangée de repos",
      instruction: "Garde chaque doigt sur sa touche de départ sans regarder le clavier.",
      phrases: [
        "fff jjj ddd kkk sss lll qqq mmm",
        "fj dk sl qm ff jj dd kk ss ll qq mm"
      ],
      tip: "Chaque doigt reste posé sur sa touche : Q-S-D-F à gauche, J-K-L-M à droite. Utilise uniquement le pouce pour Espace.",
      goal: { minAccuracy: 90, minWpm: 8, label: "Précision ≥ 90% • Vitesse ≥ 8 MPM" }
    },
    {
      id: 2,
      title: "Extension centrale : G et H",
      category: "Rangée de repos",
      instruction: "Déplace l'index gauche sur G et l'index droit sur H, puis reviens sur F et J.",
      phrases: [
        "fgf jhj fg jh ggg hhh fgf jhj",
        "fgd jhk qsdf g h jklm fg jh fj"
      ],
      tip: "Ton index gauche s'occupe de F et G, ton index droit de J et H. Ramène toujours tes index sur les ergots F et J.",
      goal: { minAccuracy: 90, minWpm: 10, label: "Précision ≥ 90% • Vitesse ≥ 10 MPM" }
    },
    {
      id: 3,
      title: "Maîtrise de la rangée de repos",
      category: "Rangée de repos",
      instruction: "Enchaîne les combinaisons et unités simples formées sur la rangée du milieu.",
      phrases: [
        "km kg mm dm hm dl ml kl",
        "fghj lkjh qsdf mlkj fdjk sqlm"
      ],
      tip: "Cherche un rythme régulier comme le pas du cheval : inutile de courir, vise d'abord zéro faute !",
      goal: { minAccuracy: 92, minWpm: 12, label: "Précision ≥ 92% • Vitesse ≥ 12 MPM" }
    },
    {
      id: 4,
      title: "Main gauche en haut : A Z E R T",
      category: "Rangée supérieure",
      instruction: "Monte le bon doigt gauche vers A, Z, E, R ou T puis redescends sur Q-S-D-F.",
      phrases: [
        "qa wz se dr ft az er ta re",
        "fa ze da re qa te sa ra tf gr"
      ],
      tip: "Glisse tes mains sous la boîte, garde les poignets souples et ramène toujours tes doigts sur Q-S-D-F après chaque extension.",
      goal: { minAccuracy: 90, minWpm: 12, label: "Précision ≥ 90% • Vitesse ≥ 12 MPM" }
    },
    {
      id: 5,
      title: "Main droite en haut : Y U I O P",
      category: "Rangée supérieure",
      instruction: "Monte le bon doigt droit vers Y, U, I, O ou P puis redescends sur J-K-L-M.",
      phrases: [
        "jy hu ju ki lo mp yu io py ui",
        "ju ki lo mp my li jo pu hy ju"
      ],
      tip: "Ton index droit gère U et Y, le majeur monte sur I, l'annulaire sur O et l'auriculaire sur P. Reviens vite sur J-K-L-M.",
      goal: { minAccuracy: 90, minWpm: 12, label: "Précision ≥ 90% • Vitesse ≥ 12 MPM" }
    },
    {
      id: 6,
      title: "Premiers mots équestres",
      category: "Rangée supérieure",
      instruction: "Combine la rangée de repos et la rangée supérieure pour taper tes premiers mots.",
      phrases: [
        "pas trot galop saut haie selle allure",
        "le joli galop du petit fer sur la piste"
      ],
      tip: "Anticipe la lettre suivante dans ta tête pour enchaîner les syllabes avec souplesse, comme un galop fluide.",
      goal: { minAccuracy: 92, minWpm: 15, label: "Précision ≥ 92% • Vitesse ≥ 15 MPM" }
    },
    {
      id: 7,
      title: "Main gauche en bas : W X C V et <",
      category: "Rangée inférieure",
      instruction: "Replie légèrement les doigts de la main gauche vers <, W, X, C et V.",
      phrases: [
        "q< qw sx dc fv q< wx cv wc xv",
        "sac axe cave vecu fief q< wx cv"
      ],
      tip: "L'auriculaire gauche atteint < et W, l'annulaire descend sur X, le majeur sur C et l'index sur V. Évite de tordre le poignet.",
      goal: { minAccuracy: 90, minWpm: 14, label: "Précision ≥ 90% • Vitesse ≥ 14 MPM" }
    },
    {
      id: 8,
      title: "Au galop avec B et N",
      category: "Rangée inférieure",
      instruction: "Frappe B avec l'index gauche et N avec l'index droit puis reviens sur F et J.",
      phrases: [
        "fb jn bn nb fb jn bon bain box",
        "sabot bride crin cheval poney jument"
      ],
      tip: "B est pour l'index gauche, N est pour l'index droit. Pense à bien replier uniquement l'index concerné.",
      goal: { minAccuracy: 92, minWpm: 16, label: "Précision ≥ 92% • Vitesse ≥ 16 MPM" }
    },
    {
      id: 9,
      title: "Toutes les lettres de A à Z",
      category: "Rangée inférieure",
      instruction: "Enchaîne des phrases complètes en utilisant les trois rangées de lettres.",
      phrases: [
        "un brave cheval blanc galope vite au vent",
        "la jeune cavaliere tient bien la bride"
      ],
      tip: "Garde les yeux fixés sur l'écran et non sur tes mains : fais confiance à tes repères F et J.",
      goal: { minAccuracy: 93, minWpm: 18, label: "Précision ≥ 93% • Vitesse ≥ 18 MPM" }
    },
    {
      id: 10,
      title: "Les Majuscules avec Shift opposé",
      category: "Majuscules & Accents",
      instruction: "Maintiens Shift avec l'auriculaire de la main opposée à la lettre majuscule.",
      phrases: [
        "Fa Ja Da Ka Sa La Qa Ma Pa Ta Ca Ba Na",
        "Bravo Camille et Victor au Galop du Moulin"
      ],
      tip: "Règle d'or du Shift : lettre à gauche -> Shift Droit ; lettre à droite -> Shift Gauche. Relâche Shift juste après la lettre.",
      goal: { minAccuracy: 92, minWpm: 18, label: "Précision ≥ 92% • Vitesse ≥ 18 MPM" }
    },
    {
      id: 11,
      title: "Accents et ponctuation belge",
      category: "Majuscules & Accents",
      instruction: "Pratique les accents (é, è, à, ù, ç) et la ponctuation (, ; : ! ? - =).",
      phrases: [
        "é è à ù ç , ; : ! ? - =",
        "où court le poulain ? à la rivière : très vite !"
      ],
      tip: "Sur AZERTY belge, é è ç à sont en haut, ù est à droite du M, et le point d'interrogation (?) s'obtient avec Shift + virgule.",
      goal: { minAccuracy: 90, minWpm: 17, label: "Précision ≥ 90% • Vitesse ≥ 17 MPM" }
    },
    {
      id: 12,
      title: "Le Grand Galop",
      category: "Fluidité & Vitesse",
      instruction: "Maintiens un rythme soutenu et régulier sur des phrases complètes d'équitation.",
      phrases: [
        "La cavalière franchit la haie fleurie avec élégance !",
        "Où galope le cheval alezan ? Vers la petite rivière bleue !",
        "Bravo : tu galopes à toute allure, sans aucune erreur."
      ],
      tip: "Respire calmement, garde un rythme régulier et laisse le cheval sauter les obstacles grâce à ta précision !",
      goal: { minAccuracy: 94, minWpm: 22, label: "Précision ≥ 94% • Vitesse ≥ 22 MPM" }
    }
  ];

  window.DactyloLevels = LEVELS;
})();
