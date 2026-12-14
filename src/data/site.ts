export interface SectionLink {
  id: 'about' | 'work' | 'quotes' | 'contact';
  label: string;
}

export interface SocialLink {
  label: string;
  /** Full URL. `null` means the link is still a TODO and renders as a placeholder. */
  href: string | null;
}

export interface Site {
  name: string;
  description: string;
  email: string;
  sections: readonly SectionLink[];
  socials: readonly SocialLink[];
}

export const site: Site = {
  name: 'Aashrita',
  description: 'Aashrita, a Computer Science student at UCLA.',
  email: 'aashritak@g.ucla.edu',
  sections: [
    { id: 'about', label: 'About' },
    { id: 'work', label: 'Work' },
    { id: 'quotes', label: 'Quotes' },
    { id: 'contact', label: 'Contact' },
  ],
  socials: [
    { label: 'GitHub', href: null }, // TODO: https://github.com/<handle>
    { label: 'LinkedIn', href: null }, // TODO: https://www.linkedin.com/in/<handle>
    { label: 'Instagram', href: null }, // TODO: https://www.instagram.com/<handle>
    { label: 'X', href: null }, // TODO: https://x.com/<handle>
  ],
};
