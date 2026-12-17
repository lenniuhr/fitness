# Which Z-Anatomy objects form each of the app's muscles. Shared by render.py,
# which reshapes the figure per muscle, and style.py, which colours it.

import re

# The app's muscle ids (src/core/types.ts) and the Z-Anatomy objects behind each.
GROUPS = {
    # Without the abdominal part: that strand runs down to the abs and breaks the
    # clean lower curve of the chest.
    "chest": r"(Clavicular|Sternocostal) head of pectoralis major",
    "shoulders": r"Clavicular part of deltoid",
    "sideDelts": r"Acromial part of deltoid",
    "rearDelts": r"Scapular spinal part of deltoid",
    "biceps": r"biceps brachii",
    "triceps": r"triceps brachii",
    "forearms": (
        r"Brachioradialis|Pronator teres|pronator teres|Flexor carpi|flexor carpi|Palmaris longus|"
        r"flexor digitorum superficialis|Flexor digitorum profundus|Flexor pollicis longus|"
        r"Extensor carpi|extensor carpi|^Extensor digitorum\.|Extensor digiti minimi|Extensor indicis|"
        r"Abductor pollicis longus|Extensor pollicis|Anconeus|Supinator|Pronator quadratus|^Skin forearm"
    ),
    "abs": r"Rectus abdominis",
    "quads": r"Rectus femoris|Vastus",
    "adductors": r"Adductor (longus|magnus|brevis|minimus)|Gracilis|Pectineus",
    "hamstrings": r"biceps femoris|Semitendinosus muscle|Semimembranosus muscle",
    "glutes": r"Gluteus (maximus|medius)",
    # With the Achilles tendon, so a calf does not end in mid-air above the heel.
    "calves": r"gastrocnemius|Soleus|Calcaneal tendon",
    "lats": r"Latissimus dorsi",
    "upperBack": r"trapezius|Rhomboid|Infraspinatus|Teres (major|minor)",
    "lowerBack": r"Posterior layer of thoracolumbar fascia|Iliocostalis lumborum|Longissimus thoracis|Multifidus lumborum",
}

# Muscles the app has no name for. They never take a highlight, but a line
# around each set keeps the body readable.
UNNAMED = {
    "flank": r"Abdominal part of pectoralis major|External abdominal oblique|Serratus anterior",
    "innerThigh": r"Sartorius|Iliacus|Psoas",
    "outerHip": r"Tensor fasciae latae|Iliotibial tract|Gluteus minimus|Hip bone",
    "shin": r"Tibialis anterior|Extensor digitorum longus|Extensor hallucis longus|Fibularis|^Tibia|^Fibula|^Patella|^Femur|^Skin (leg|foot)|Flexor (digitorum|hallucis) longus|Tibialis posterior|Plantaris",
    "head": r"^Skin (head|ear)",
    "neck": r"^Skin neck|^Clavicle|Subclavius",
}


def group_of(name):
    """The app muscle an object belongs to, or None for the rest of the body."""
    for group, pattern in GROUPS.items():
        if re.search(pattern, name):
            return group
    return None


def unnamed_of(name):
    """The set of unnamed body parts an object belongs to, or None."""
    for part, pattern in UNNAMED.items():
        if re.search(pattern, name):
            return part
    return None
