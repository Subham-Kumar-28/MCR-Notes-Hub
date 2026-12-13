export interface CampusPhoto {
  id: string;
  src: string;
  shortLabel: string;
  title: string;
  caption: string;
  alt: string;
}

export const CAMPUS_PHOTOS: CampusPhoto[] = [
  {
    id: 'main-entrance',
    src: '/assets/aistudio/marwari_images_afa3b7ce.jpg',
    shortLabel: 'Main Entrance',
    title: 'Main Entrance Gate & Signboard',
    caption: 'Main Entrance Gate & Signboard · Marwari College, Ranchi (Estd. 1963)',
    alt: 'Marwari College, Ranchi main entrance gate and signboard established 1963',
  },
  {
    id: 'campus-courtyard',
    src: '/assets/aistudio/images_8dd4fbef.jpg',
    shortLabel: 'Campus Courtyard',
    title: 'Campus Courtyard & Academic Wings',
    caption: 'Elevated view of the green lawn, conifer tree, and academic blocks inside the campus',
    alt: 'Elevated view of Marwari College, Ranchi campus courtyard, green lawn, and academic wings',
  },
  {
    id: 'academic-walkway',
    src: '/assets/aistudio/MCR_images_a5222122.jpg',
    shortLabel: 'Academic Block',
    title: 'Campus Academic Block & Walkway',
    caption: 'Inner academic building and student walkway · Lake Road, Hindpiri, Ranchi',
    alt: 'Marwari College, Ranchi inner campus walkway and academic building',
  },
  {
    id: 'leadership-seminar',
    src: '/assets/aistudio/marwari-college_acad44a3.jpg',
    shortLabel: 'Student Seminar',
    title: 'Seminar on Leadership Development',
    caption: 'Students and faculty gathered during the Seminar on Leadership Development',
    alt: 'Marwari College, Ranchi students and faculty at a classroom Seminar on Leadership Development',
  },
  {
    id: 'auditorium-exterior',
    src: '/assets/aistudio/marwari-college-ranchi-282396_2505c475.webp',
    shortLabel: 'Auditorium',
    title: 'College Auditorium Exterior',
    caption: 'Marwari College Auditorium entrance and paved front courtyard',
    alt: 'Exterior view of the Marwari College, Ranchi Auditorium building and courtyard',
  },
  {
    id: 'yuva-mahotsav',
    src: '/assets/aistudio/marwari-college-ranchi-282405_620dca15.webp',
    shortLabel: 'Yuva Mahotsav',
    title: 'Yuva Mahotsav in the Auditorium',
    caption: 'Students attending the annual Yuva Mahotsav cultural program inside the college auditorium',
    alt: 'Packed Marwari College, Ranchi auditorium during the Yuva Mahotsav student event',
  },
];
