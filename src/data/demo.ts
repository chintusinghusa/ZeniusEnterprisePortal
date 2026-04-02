export const teamingPartners = [
  {
    name: "Aster Federal",
    focus: "Cloud modernization",
    socioStatus: "WOSB",
    region: "Mid-Atlantic"
  },
  {
    name: "Northline Analytics",
    focus: "Data engineering",
    socioStatus: "SDVOSB",
    region: "National"
  },
  {
    name: "Summit Vector",
    focus: "Cyber operations",
    socioStatus: "8(a)",
    region: "Southeast"
  }
];

export const recruitingPipeline = [
  {
    role: "Platform Engineer",
    stage: "Panel interview",
    applicants: 5,
    owner: "Talent Team"
  },
  {
    role: "Proposal Manager",
    stage: "Hiring manager review",
    applicants: 7,
    owner: "Growth Ops"
  },
  {
    role: "Data Analyst",
    stage: "Offer pending",
    applicants: 2,
    owner: "Delivery Leadership"
  }
];

export const recruitingJobs = [
  {
    internalJobId: "ZEN-ATS-1042",
    title: "Senior Platform Engineer",
    clientName: "Department of Energy",
    location: "Washington, DC / Remote",
    priority: "Critical",
    status: "Open",
    description: "Cloud modernization and platform delivery leadership."
  },
  {
    internalJobId: "ZEN-ATS-1043",
    title: "Proposal Manager",
    clientName: "DHA",
    location: "Remote",
    priority: "High",
    status: "Open",
    description: "Proposal leadership with capture support and volume coordination."
  },
  {
    internalJobId: "ZEN-ATS-1044",
    title: "Data Analyst",
    clientName: "USDA",
    location: "Kansas City, MO",
    priority: "Medium",
    status: "On Hold",
    description: "Analytics operations support and client reporting."
  }
];

export const recruitingCandidates = [
  {
    fullName: "Taylor Brooks",
    email: "taylor.brooks@example.com",
    phone: "202-555-0147",
    source: "Referral",
    location: "Baltimore, MD",
    skillsSummary: "AWS, Kubernetes, CI/CD, FedRAMP delivery",
    resumeUrl: "https://example.com/taylor-brooks-resume.pdf",
    resumeFileName: "taylor-brooks-resume.pdf",
    candidateStatus: "Active",
    ownerName: "Talent Team",
    profileFreshnessDays: 3
  },
  {
    fullName: "Jordan Patel",
    email: "jordan.patel@example.com",
    phone: "410-555-0121",
    source: "LinkedIn",
    location: "Arlington, VA",
    skillsSummary: "Capture support, proposal management, compliance matrices",
    resumeUrl: "https://example.com/jordan-patel-resume.pdf",
    resumeFileName: "jordan-patel-resume.pdf",
    candidateStatus: "Submitted",
    ownerName: "Recruiting Manager",
    profileFreshnessDays: 12
  },
  {
    fullName: "Morgan Ellis",
    email: "morgan.ellis@example.com",
    phone: "301-555-0182",
    source: "ClearanceJobs",
    location: "Rockville, MD",
    skillsSummary: "SQL, Tableau, healthcare analytics, stakeholder reporting",
    resumeUrl: "https://example.com/morgan-ellis-resume.pdf",
    resumeFileName: "morgan-ellis-resume.pdf",
    candidateStatus: "Active",
    ownerName: "Talent Team",
    profileFreshnessDays: 27
  }
];

export const recruitingApplications = [
  {
    candidateName: "Taylor Brooks",
    jobTitle: "Senior Platform Engineer",
    clientName: "Department of Energy",
    stage: "Review",
    submissionReady: false,
    interviewerOwner: "Cloud Delivery Lead",
    lastStageChangeAt: "2026-03-31T09:20:00Z"
  },
  {
    candidateName: "Jordan Patel",
    jobTitle: "Proposal Manager",
    clientName: "DHA",
    stage: "Submitted",
    submissionReady: true,
    interviewerOwner: "Capture Lead",
    lastStageChangeAt: "2026-03-31T12:00:00Z"
  },
  {
    candidateName: "Morgan Ellis",
    jobTitle: "Data Analyst",
    clientName: "USDA",
    stage: "Pipeline",
    submissionReady: false,
    interviewerOwner: null,
    lastStageChangeAt: "2026-03-30T08:15:00Z"
  }
];

export const recruitingJobNotes = [
  {
    jobTitle: "Senior Platform Engineer",
    authorName: "Talent Team",
    note: "Client emphasized Kubernetes migration experience and public cloud certifications.",
    createdAt: "2026-03-29T14:30:00Z"
  },
  {
    jobTitle: "Proposal Manager",
    authorName: "Recruiting Manager",
    note: "Priority raised after capture lead requested shortlist by Friday.",
    createdAt: "2026-03-30T09:15:00Z"
  }
];

export const recruitingJobBoardPostings = [
  {
    jobTitle: "Senior Platform Engineer",
    providerKey: "linkedin",
    boardName: "LinkedIn",
    postingStatus: "Live",
    expiresAt: "2026-04-15T00:00:00Z",
    publishedAt: "2026-03-30T10:00:00Z",
    publishUrl: "https://www.linkedin.com/jobs/view/zen-ats-1042"
  },
  {
    jobTitle: "Proposal Manager",
    providerKey: "indeed",
    boardName: "Indeed",
    postingStatus: "Expiring Soon",
    expiresAt: "2026-04-03T00:00:00Z",
    publishedAt: "2026-03-20T09:30:00Z",
    publishUrl: "https://www.indeed.com/viewjob?jk=zen-ats-1043"
  },
  {
    jobTitle: "Data Analyst",
    providerKey: "clearancejobs",
    boardName: "ClearanceJobs",
    postingStatus: "Draft",
    expiresAt: null,
    publishedAt: null,
    publishUrl: null
  },
  {
    jobTitle: "Senior Platform Engineer",
    providerKey: "dice",
    boardName: "Dice",
    postingStatus: "Live",
    expiresAt: "2026-04-20T00:00:00Z",
    publishedAt: "2026-03-31T08:00:00Z",
    publishUrl: "https://www.dice.com/job-detail/zen-ats-1042"
  }
];

export const recruitingSubmissions = [
  {
    candidateName: "Jordan Patel",
    jobTitle: "Proposal Manager",
    submittedTo: "DHA Program Office",
    templateName: "Executive Summary Submission",
    status: "Sent",
    submissionPayload: {
      templateKey: "executive-summary"
    },
    sentAt: "2026-03-31T12:00:00Z",
    redactedFields: ["phone", "home_address"]
  }
];

export const recruitingCandidateNotes = [
  {
    candidateName: "Taylor Brooks",
    authorName: "Talent Team",
    note: "Strong cloud delivery background. Keep warm for client-facing roles with Kubernetes depth.",
    createdAt: "2026-03-31T14:05:00Z"
  },
  {
    candidateName: "Jordan Patel",
    authorName: "Recruiting Manager",
    note: "Excellent proposal operations communication. Good fit for fast-turn client submissions.",
    createdAt: "2026-03-31T10:40:00Z"
  }
];

export const recruitingActivityEvents = [
  {
    id: "taylor-application-created",
    candidateName: "Taylor Brooks",
    jobTitle: "Senior Platform Engineer",
    actorName: "Talent Team",
    eventType: "application_created",
    headline: "Added to ATS pipeline",
    detail: "Candidate was attached to the requisition and entered into recruiting workflow.",
    stageLabel: "Review",
    createdAt: "2026-03-30T15:00:00Z"
  },
  {
    id: "taylor-stage-review",
    candidateName: "Taylor Brooks",
    jobTitle: "Senior Platform Engineer",
    actorName: "Recruiting Manager",
    eventType: "stage_changed",
    headline: "Moved to Review",
    detail: "Profile aligned with Kubernetes migration and FedRAMP experience needs.",
    stageLabel: "Review",
    createdAt: "2026-03-31T09:20:00Z"
  },
  {
    id: "jordan-note",
    candidateName: "Jordan Patel",
    jobTitle: "Proposal Manager",
    actorName: "Recruiting Manager",
    eventType: "candidate_note",
    headline: "Recruiter note added",
    detail: "Hiring team asked for a shortlist-ready version of this profile by Friday afternoon.",
    stageLabel: null,
    createdAt: "2026-03-31T10:40:00Z"
  },
  {
    id: "jordan-submission",
    candidateName: "Jordan Patel",
    jobTitle: "Proposal Manager",
    actorName: "Talent Team",
    eventType: "submission",
    headline: "Submission sent to client",
    detail: "Executive summary submission package was prepared and sent to the program office.",
    stageLabel: "Submitted",
    createdAt: "2026-03-31T12:00:00Z"
  }
];

export const recruitingInterviewFeedback = [
  {
    id: "jordan-feedback-1",
    candidateName: "Jordan Patel",
    jobTitle: "Proposal Manager",
    interviewerName: "Capture Lead",
    recommendation: "Advance",
    notes: "Strong client-ready communication and solid proposal operations discipline.",
    createdAt: "2026-03-31T15:30:00Z"
  }
];

export const recruitingBoardActivities = [
  {
    id: "linkedin-application-1",
    providerKey: "linkedin",
    boardName: "LinkedIn",
    jobTitle: "Senior Platform Engineer",
    activityType: "application",
    headline: "New LinkedIn applicant",
    detail: "A platform-focused candidate applied from the LinkedIn posting this morning.",
    activityAt: "2026-03-31T13:20:00Z",
    candidateName: "Casey Monroe",
    applicationStage: "Pipeline"
  },
  {
    id: "dice-view-spike-1",
    providerKey: "dice",
    boardName: "Dice",
    jobTitle: "Senior Platform Engineer",
    activityType: "view_spike",
    headline: "Dice posting traffic spike",
    detail: "Views increased 38% over the last 24 hours for this role.",
    activityAt: "2026-03-31T11:10:00Z"
  },
  {
    id: "indeed-expiry-1",
    providerKey: "indeed",
    boardName: "Indeed",
    jobTitle: "Proposal Manager",
    activityType: "expiry_alert",
    headline: "Indeed posting nearing expiry",
    detail: "This posting expires in less than 72 hours and should be refreshed.",
    activityAt: "2026-03-31T09:45:00Z"
  },
  {
    id: "clearancejobs-sync-1",
    providerKey: "clearancejobs",
    boardName: "ClearanceJobs",
    jobTitle: "Data Analyst",
    activityType: "sync",
    headline: "Board sync completed",
    detail: "The latest platform sync ran successfully but no new applicants were found.",
    activityAt: "2026-03-31T08:30:00Z"
  }
];

export const teamingPursuits = [
  {
    title: "DHA Data Modernization BPA",
    customerName: "Defense Health Agency",
    stage: "Teaming review",
    dueDate: "2026-04-18"
  },
  {
    title: "VA Platform Engineering Support",
    customerName: "Department of Veterans Affairs",
    stage: "Bid/no-bid",
    dueDate: "2026-04-30"
  },
  {
    title: "USDA Analytics Operations",
    customerName: "USDA",
    stage: "Proposal development",
    dueDate: "2026-05-08"
  }
];
