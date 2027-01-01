// The objects on the About page's workbench and what each one says.
import { aboutMe } from '../site';
import { education, experience, honors, publication, skills } from '../resume';

export interface BenchObject {
  id: string;
  name: string; // what the object is
  label: string; // what it is about
  title: string;
  kicker?: string;
  text?: string[];
  points?: string[];
  groups?: { group: string; items: string[] }[];
  note?: string;
  link?: { href: string; text: string };
  resume?: boolean;
}
const [iitd, grader, coopts] = experience;
const project = (slug: string) => ({ href: `/projects/${slug}/`, text: 'Open the project' });

export const objects: BenchObject[] = [
  {
    id: 'notebook', name: 'Notebook', label: 'About me', title: 'What I do', kicker: 'About me',
    text: [
      "I'm a junior in Mechanical Engineering at UCLA. I work on getting heat out of things that make a lot of it in a small space: processor packages, the memory beside them, and battery cells.",
      'I set up the model, check it against hand calculations, mesh studies or energy balances, and say clearly what is simulated, what is predicted and what is still to be built.',
    ],
    points: aboutMe.groups[1].points,
  },
  {
    id: 'papers', name: 'Marked papers', label: 'UCLA', title: education.school, kicker: education.grad,
    text: [`${education.degree}. GPA ${education.gpa}.`, `Coursework: ${education.coursework.join(', ')}.`, `${grader.role}, ${grader.when}:`],
    points: grader.points,
  },
  {
    id: 'honeycomb', name: 'Honeycomb panel', label: 'IIT Delhi', title: iitd.org, kicker: iitd.when,
    text: [`${iitd.role}.`], points: iitd.points,
    note: 'The panel here shows the idea at a larger scale: rubber, steel, rubber.',
  },
  {
    id: 'prototype', name: 'Prototype blocks', label: 'CO-OPTS', title: coopts.org, kicker: coopts.when,
    text: [`${coopts.role}, ${coopts.place.toLowerCase()}.`], points: coopts.points,
    note: "These blocks are a stand-in. They don't show the real product.",
  },
  {
    id: 'brace', name: 'Knee brace', label: 'Publication', title: 'Exoskeleton for Knee Arthritis Patients', kicker: '2021',
    text: [publication.text], link: { href: publication.doi, text: 'Read the paper' },
    note: 'This is a general knee brace, not the design in the paper.',
  },
  {
    id: 'honours', name: 'Framed card', label: 'Honours', title: 'Honours', points: honors,
  },
  {
    id: 'monitor', name: 'Monitor', label: 'OpenFOAM', title: 'Heat transfer CFD in OpenFOAM', kicker: 'How I work',
    text: [
      'I solve the coolant flow and the heat conduction in the solid parts together, then check the answer with energy balances and mesh studies.',
      'The temperature map is from my microchannel lid study. Its peak is 35.2 K above the coolant inlet, simulated.',
    ],
    note: 'The moving residual plot and solver text are an illustration, not a saved log.',
    link: project('microchannel-package-lid'),
  },
  {
    id: 'lid', name: 'Finned copper lid', label: 'Microchannel lid', title: 'Microchannel package lid', kicker: 'Project',
    text: ['Cooling fins cut straight into the lid of a 1.4 kW processor package. The peak lid temperature rise is 13.8% lower than with a standard cold plate at the same flow and pressure drop, simulated.'],
    note: 'Enlarged, with wider fins. The simulated fins and gaps are 0.15 mm.', link: project('microchannel-package-lid'),
  },
  {
    id: 'hbm', name: 'Processor package', label: 'HBM memory', title: 'Memory temperatures under a cold plate', kicker: 'Project',
    text: ['A processor with two memory stacks on each side, under one liquid-cooled plate. At 1.5 L/min the memory at the coolant outlet runs about 10 °C hotter than the memory at the inlet, simulated.'],
    note: 'Enlarged so the layers in each stack are visible.', link: project('hbm-memory-temperatures'),
  },
  {
    id: 'battery', name: 'Battery module', label: 'EV battery', title: 'EV battery cold plate', kicker: 'Project',
    text: ['The pin-fin channel body, with the assembled test module behind it: four aluminium blocks stand in for battery cells. The pin-fin layout cools almost as well as the serpentine at about 1/27 of the pressure drop, simulated.'],
    note: 'Shown as I designed it. The rig has not been built yet.', link: project('ev-battery-cold-plate'),
  },
  {
    id: 'claw', name: 'Robot arm', label: 'Iris Claw', title: 'Iris Claw', kicker: 'Project',
    text: ['A 6-DOF robotic arm with a four-finger, tendon-driven claw that I designed in SolidWorks. In Isaac Sim it picked and carried 58 of 60 objects with camera guidance, simulated.'],
    note: 'My SolidWorks model at about half size.', link: project('iris-claw'),
  },
  {
    id: 'exosuit', name: 'Elbow brace', label: 'Exosuit', title: 'Gesture-controlled elbow exosuit', kicker: 'Project',
    text: ['A powered elbow brace for people who cannot move one arm. Teeth taps arm it and head tilt drives it. I sized the cable drive for a predicted peak torque of 6.34 N·m.'],
    note: 'The elbow section of my SolidWorks assembly.', link: project('gesture-exosuit'),
  },
  {
    id: 'coldplate', name: 'Copper cold plate', label: "What I'm after", title: "What I'm looking for", kicker: 'Next',
    points: aboutMe.groups[2].points,
    text: ['Abstracts on my lid and memory studies have been accepted for the ASME Summer Heat Transfer Conference 2027. The full papers are in preparation and have not been peer reviewed.'],
    note: 'A general cold plate, not one of my designs.',
  },
  { id: 'tray', name: 'Tool tray', label: 'Skills', title: 'Skills', groups: skills },
  {
    id: 'resume', name: 'Clipboard', label: 'Resume', title: 'Resume and contact', kicker: 'Get in touch',
    text: ['Download my resume or get in touch.'], resume: true,
  },
];
