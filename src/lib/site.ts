// One place for personal details used across the site.
export const site = {
  name: 'Mahatwa Kumar',
  title: 'Mahatwa Kumar · Mechanical Engineering',
  headline: 'Mechanical engineering student working on thermal design and electronics cooling',
  description:
    'Portfolio of Mahatwa Kumar, Mechanical Engineering junior at UCLA: thermal design, electronics cooling, liquid cold plates and heat transfer CFD.',
  email: 'mahatwa1856@g.ucla.edu',
  linkedin: 'https://www.linkedin.com/in/mahatwakumar',
  githubUser: 'MahatwaKumar',
  school: 'University of California, Los Angeles (UCLA)',
  location: 'Los Angeles, CA',
};

export const githubUrl = site.githubUser ? `https://github.com/${site.githubUser}` : '';

export const filters = [
  { id: 'all', label: 'All' },
  { id: 'thermal', label: 'Thermal' },
  { id: 'cfd', label: 'CFD' },
  { id: 'cad', label: 'CAD' },
  { id: 'embedded', label: 'Embedded' },
  { id: 'robotics', label: 'Robotics' },
] as const;

export type TagId = Exclude<(typeof filters)[number]['id'], 'all'>;

export const statusLabels = {
  complete: 'Complete',
  'build-in-progress': 'Design complete, build in progress',
  'in-progress': 'In progress',
} as const;
export type Status = keyof typeof statusLabels;

// "About me" text shown on the home page and the About page.
export const aboutMe = {
  intro:
    "I'm a Mechanical Engineering junior at UCLA. I work on getting heat out of things that make a lot of it in a small space: processor packages, the memory beside them, and battery cells. I use hand calculations, heat transfer CFD and careful design to get there. On every project I say what I set out to answer, how I approached it, what the analysis showed and what went wrong along the way.",
  groups: [
    {
      title: 'What I work on',
      points: [
        'Liquid cooling for processor packages: a microchannel lid for a 1.4 kW processor, and memory temperatures under a cold plate',
        'Battery cooling: three channel layouts for a cell cold plate, compared on temperature and pumping power',
        'Conjugate heat transfer CFD in OpenFOAM and Ansys Fluent, checked with hand calculations, energy balances and mesh studies',
        'Mechanical design in SolidWorks and Fusion 360, including a robotic arm and an assistive exosuit',
      ],
    },
    {
      title: 'What interests me',
      points: [
        'Cooling kilowatt-class chips, where each layer between the silicon and the coolant costs temperature',
        'Keeping memory and battery cells at an even temperature, not just a low one',
        'Getting more cooling from each watt of pumping power',
        'Taking a design from simulation to a part I can print, build and test',
      ],
    },
    {
      title: "What I'm looking for",
      points: [
        'Internships and research roles in thermal engineering, electronics cooling or battery thermal management',
        'Teams working on data-centre hardware, chip packages, EVs or aerospace',
        'Work where simulation is checked against hardware and test data',
      ],
    },
  ],
};
