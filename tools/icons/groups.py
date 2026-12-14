# Which Z-Anatomy objects form each of the app's muscles. Shared by render.py,
# which reshapes the figure per muscle, and style.py, which colours it.

import re

# The app's muscle ids (src/core/types.ts) and the Z-Anatomy objects behind each.
GROUPS = {
    "chest": r"pectoralis major",
    "shoulders": r"(Clavicular|Scapular spinal) part of deltoid",
    "sideDelts": r"Acromial part of deltoid",
    "biceps": r"biceps brachii",
    "triceps": r"triceps brachii",
    "forearms": (
        r"Brachioradialis|Pronator teres|pronator teres|Flexor carpi|flexor carpi|Palmaris longus|"
        r"flexor digitorum superficialis|Flexor digitorum profundus|Flexor pollicis longus|"
        r"Extensor carpi|extensor carpi|^Extensor digitorum\.|Extensor digiti minimi|Extensor indicis|"
        r"Abductor pollicis longus|Extensor pollicis|Anconeus|Supinator|Pronator quadratus"
    ),
    "abs": r"Rectus abdominis",
    "quads": r"Rectus femoris|Vastus",
    "hamstrings": r"biceps femoris|Semitendinosus muscle|Semimembranosus muscle",
    "glutes": r"Gluteus (maximus|medius)",
    # With the Achilles tendon, so a calf does not end in mid-air above the heel.
    "calves": r"gastrocnemius|Soleus|Calcaneal tendon",
    "lats": r"Latissimus dorsi",
    "upperBack": r"trapezius|Rhomboid|Infraspinatus|Teres (major|minor)",
    "lowerBack": r"Posterior layer of thoracolumbar fascia|Iliocostalis lumborum|Longissimus thoracis|Multifidus lumborum",
}


def group_of(name):
    """The app muscle an object belongs to, or None for the rest of the body."""
    for group, pattern in GROUPS.items():
        if re.search(pattern, name):
            return group
    return None
