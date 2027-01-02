export interface EducationItem {
  degree: string;
  institution: string;
  year: string;
  summary: string;
}

export interface ExperienceItem {
  role: string;
  company: string;
  period: string;
  summary: string;
  highlights: string[];
}

export interface CertificationItem {
  title: string;
  issuer: string;
  date: string;
}

export interface SkillGroup {
  name: string;
  items: string[];
}

export const profile = {
  name: 'Mahbub Oyekunle Bello',
  shortName: 'Mahbub Bello',
  title: 'Data Scientist & AI Engineer',
  location: 'Coventry, United Kingdom',
  shortLocation: 'Coventry, UK',
  email: 'mahbubbello@gmail.com',
  url: 'https://mahbubbello.com',
  socials: {
    github: 'https://github.com/horyekhunley',
    linkedin: 'https://www.linkedin.com/in/mahbub-bello',
    x: 'https://www.twitter.com/mahbub_bello',
  },
  about: [
    "I'm a versatile AI/ML engineer with experience in developing end-to-end data platforms and cloud-based solutions. Currently based in the United Kingdom, I specialize in LLM applications and AI platform development.",
    'My journey spans from Chemical Engineering to the cutting edge of artificial intelligence, driven by a passion for solving complex problems through technology and data.',
  ],
  focus: [
    'LLM fine-tuning and optimization for production environments',
    'RAG (Retrieval-Augmented Generation) systems',
    'Vector databases and semantic search',
    'Scalable AI platform architecture',
  ],
  education: [
    {
      degree: 'MSc Artificial Intelligence and Data Science',
      institution: 'University of Hull',
      year: '2024',
      summary:
        'Focused on fundamentals of data science, big data mining, AI applications, and research methodology. Completed dissertation on "An Experimental Stack Overflow Chatbot" leveraging NLP and machine learning.',
    },
    {
      degree: 'Diploma in Software Engineering',
      institution: 'AltSchool Africa',
      year: '2023',
      summary: 'Specialized in backend development, API design, and cloud technologies.',
    },
    {
      degree: 'B.Eng Chemical Engineering',
      institution: 'University of Ilorin',
      year: '2019',
      summary:
        'Foundation in engineering mathematics, computer applications, and process engineering. Dissertation: "Synthesis of Polystyrene Sulphonate Resins for Water Purification."',
    },
  ] satisfies EducationItem[],
  certifications: [
    {
      title: 'Train & Fine-Tune LLMs for Production',
      issuer: 'Gen AI 360 (Activeloop, TowardsAI & Intel)',
      date: 'Nov 2024',
    },
    {
      title: 'RAG for Production with LangChain & LlamaIndex',
      issuer: 'Gen AI 360 (Activeloop, TowardsAI & Intel)',
      date: 'Nov 2024',
    },
    {
      title: 'LangChain & Vector Databases in Production',
      issuer: 'Gen AI 360 (Activeloop, TowardsAI & Intel)',
      date: 'Oct 2024',
    },
  ] satisfies CertificationItem[],
  skills: [
    {
      name: 'AI & Machine Learning',
      items: ['PyTorch', 'TensorFlow', 'scikit-learn', 'LLMs & RAG'],
    },
    {
      name: 'Backend & APIs',
      items: ['Python', 'Java', 'Node.js', 'Go', 'REST & gRPC'],
    },
    {
      name: 'Data & Databases',
      items: ['PostgreSQL', 'MySQL', 'MongoDB', 'ETL & Spark'],
    },
    {
      name: 'Cloud & Practices',
      items: ['Docker', 'Kubernetes', 'Git & GitHub', 'Agile / Scrum'],
    },
  ] satisfies SkillGroup[],
  experience: [
    {
      role: 'Business Analyst / Scrum Master',
      company: 'FirstLeaderSoft',
      period: '2022–2023',
      summary:
        'Cloud-based data platforms, Docker containerization, and scalable ML pipelines.',
      highlights: [
        'Implemented cloud-based data platforms resulting in 40% improvement in project delivery efficiency.',
        'Led containerization of applications using Docker, improving deployment efficiency by 30%.',
        'Collaborated with cross-functional teams to develop and maintain scalable ML pipelines.',
      ],
    },
    {
      role: 'End-user Support Specialist',
      company: 'Airtel Nigeria',
      period: '2021–2023',
      summary:
        'IT infrastructure optimization, network efficiency, and operational workflows.',
      highlights: [
        'Enhanced network efficiency by 30% through optimized IT infrastructure.',
        'Achieved 95% user support satisfaction rate through excellent service delivery.',
        'Improved operational workflows, resulting in 25% reduction in system downtime.',
      ],
    },
  ] satisfies ExperienceItem[],
};
