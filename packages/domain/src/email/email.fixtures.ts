import type { EmailClassification } from "../enums";
import type { EmailContent } from "./types";

/**
 * A labeled corpus of job-search email, written to match the shape of real
 * messages from applicant tracking systems, recruiters and job boards.
 * Companies and people are fictional. Used by the tests and the quality report.
 */
export type EmailFixture = {
  id: string;
  email: EmailContent;
  expected: {
    relevant: boolean;
    classification?: EmailClassification;
    /** Inclusive bounds for the classifier's confidence. */
    confidence?: [number, number];
    companyName?: string | null;
    jobTitle?: string | null;
    atsJobId?: string | null;
  };
};

const email = (
  fields: Partial<EmailContent> &
    Pick<EmailContent, "fromEmail" | "subject" | "body">,
): EmailContent => ({
  fromName: null,
  snippet: fields.body.slice(0, 160),
  labels: ["INBOX", "CATEGORY_UPDATES"],
  hasListUnsubscribe: false,
  links: [],
  calendarStart: null,
  ...fields,
});

export const EMAIL_FIXTURES: EmailFixture[] = [
  // Application confirmations
  {
    // Oracle's recruiting cloud sends in the employer's name.
    id: "oracle-recruiting-confirmation",
    email: email({
      fromName: "Northwind Bank & Co. Human Resources",
      fromEmail: "northwind@workflow.mail.us2.cloud.oracle.com",
      subject: "We received your job application (Job Number: 210012345)",
      body: "Dear Sam,\n\nThank you for your interest in the Software Engineer Program. We received your job application and will review it.\n\nNorthwind Bank & Co. Talent Acquisition",
    }),
    expected: {
      relevant: true,
      classification: "APPLICATION_CONFIRMATION",
      companyName: "Northwind Bank",
    },
  },
  {
    // Says what happens if it doesn't work out; still only a confirmation.
    id: "confirmation-with-if-not-selected",
    email: email({
      fromName: "Wingtip Careers",
      fromEmail: "careers@wingtip.example",
      subject: "Thanks for applying to Wingtip",
      body: "Hi Sam,\n\nThanks for applying to the Software Engineer role at Wingtip. We've received your application and our team will review it.\n\nIf you are not selected for this position, keep an eye on our jobs page as we're growing and adding openings.",
    }),
    expected: {
      relevant: true,
      classification: "APPLICATION_CONFIRMATION",
      companyName: "Wingtip",
    },
  },
  {
    id: "greenhouse-confirmation",
    email: email({
      fromName: "Northwind Labs Hiring Team",
      fromEmail: "no-reply@us.greenhouse-mail.io",
      subject: "Thank you for applying to Northwind Labs",
      body: "Hi Sam,\n\nThanks for applying to the Platform Engineer position at Northwind Labs. We've received your application and our team will review it shortly. If your experience is a match, a recruiter will reach out to schedule an interview.\n\nWe offer competitive benefits and a remote-first culture.\n\nNorthwind Labs Recruiting",
      links: ["https://job-boards.greenhouse.io/northwindlabs/jobs/4012345"],
    }),
    expected: {
      relevant: true,
      classification: "APPLICATION_CONFIRMATION",
      confidence: [0.97, 0.97],
      companyName: "Northwind Labs",
      jobTitle: "Platform Engineer",
      atsJobId: "4012345",
    },
  },
  {
    id: "lever-confirmation",
    email: email({
      fromName: "Fabrikam",
      fromEmail: "no-reply@hire.lever.co",
      subject: "Fabrikam: your application has been received",
      body: "Thank you for your application for the Backend Engineer, Payments role at Fabrikam. Your application has been submitted successfully. View the posting: https://jobs.lever.co/fabrikam/2f9c6a10-5b7e-4d3a-9c21-8e4f0b6d7a13",
    }),
    expected: {
      relevant: true,
      classification: "APPLICATION_CONFIRMATION",
      companyName: "Fabrikam",
      jobTitle: "Backend Engineer, Payments",
      atsJobId: "2f9c6a10-5b7e-4d3a-9c21-8e4f0b6d7a13",
    },
  },
  {
    id: "ashby-confirmation",
    email: email({
      fromName: "Tailspin",
      fromEmail: "no-reply@ashbyhq.com",
      subject: "Thanks for applying to Tailspin!",
      body: "Hi Sam, thanks for applying for the Product Designer role at Tailspin. We'll be in touch soon.",
    }),
    expected: {
      relevant: true,
      classification: "APPLICATION_CONFIRMATION",
      companyName: "Tailspin",
      jobTitle: "Product Designer",
    },
  },
  {
    id: "workday-confirmation",
    email: email({
      fromName: "Contoso Careers",
      fromEmail: "contoso@myworkday.com",
      subject: "Application received: Data Analyst",
      body: "Dear Sam, we have received your application for the Data Analyst position. You can track the status of your application in our candidate home.",
    }),
    expected: {
      relevant: true,
      classification: "APPLICATION_CONFIRMATION",
      companyName: "Contoso",
      jobTitle: "Data Analyst",
    },
  },
  {
    id: "company-confirmation",
    email: email({
      fromName: "Globex Careers",
      fromEmail: "careers@globex.example",
      subject: "We received your application",
      body: "Thank you for your interest in Globex. We have received your application for the Site Reliability Engineer role and will review it carefully.",
    }),
    expected: {
      relevant: true,
      classification: "APPLICATION_CONFIRMATION",
      // Not from an ATS, so short of automatic.
      confidence: [0.93, 0.93],
      companyName: "Globex",
      jobTitle: "Site Reliability Engineer",
    },
  },
  {
    id: "linkedin-easy-apply",
    email: email({
      fromName: "LinkedIn",
      fromEmail: "jobs-noreply@linkedin.com",
      subject: "Your application was sent to Initech",
      body: "Your application was sent to Initech. Software Engineer II, Initech, Austin, TX. Applied on LinkedIn.",
      labels: ["INBOX", "CATEGORY_UPDATES"],
    }),
    expected: { relevant: true, classification: "APPLICATION_CONFIRMATION" },
  },

  // Rejections
  {
    id: "rejection-standard",
    email: email({
      fromName: "Northwind Labs Hiring Team",
      fromEmail: "no-reply@us.greenhouse-mail.io",
      subject: "Your application to Northwind Labs",
      body: "Hi Sam,\n\nThank you for your interest in the Platform Engineer position. Unfortunately, we have decided to move forward with other candidates whose experience more closely matches our needs. We wish you the best in your search.",
    }),
    expected: {
      relevant: true,
      classification: "REJECTION",
      confidence: [0.97, 0.97],
      companyName: "Northwind Labs",
    },
  },
  {
    id: "rejection-warm",
    email: email({
      fromName: "Priya Raman",
      fromEmail: "priya@fabrikam.example",
      subject: "Following up on your interviews",
      body: "Hi Sam, thank you so much for the time you spent with the team last week. We really enjoyed speaking with you. After careful consideration, we will not be moving forward with your candidacy for the Backend Engineer role. I'd love to stay in touch.",
    }),
    expected: { relevant: true, classification: "REJECTION" },
  },
  {
    id: "rejection-filled",
    email: email({
      fromName: "Tailspin Recruiting",
      fromEmail: "recruiting@tailspin.example",
      subject: "Update on your application",
      body: "Hello, we wanted to let you know that the position has been filled. Thank you for applying.",
    }),
    expected: { relevant: true, classification: "REJECTION" },
  },
  {
    id: "rejection-regret",
    email: email({
      fromName: "Contoso Careers",
      fromEmail: "contoso@myworkday.com",
      subject: "Regarding your application for Data Analyst",
      body: "Dear Sam, we regret to inform you that you have not been selected for the Data Analyst position.",
    }),
    expected: { relevant: true, classification: "REJECTION" },
  },

  // Assessments
  {
    id: "assessment-hackerrank",
    email: email({
      fromName: "Globex Talent",
      fromEmail: "talent@globex.example",
      subject: "Next steps: online assessment",
      body: "Hi Sam, as a next step we'd like you to complete our online assessment within 7 days. Start here: https://www.hackerrank.com/test/abc123",
      links: ["https://www.hackerrank.com/test/abc123"],
    }),
    expected: {
      relevant: true,
      classification: "ASSESSMENT",
      confidence: [0.96, 0.96],
    },
  },
  {
    id: "assessment-take-home",
    email: email({
      fromName: "Jordan Lee",
      fromEmail: "jordan@initech.example",
      subject: "Take-home exercise for the Frontend Engineer role",
      body: "Hi Sam, great chatting today! Attached is the take-home assignment. Please send it back by Friday.",
    }),
    expected: { relevant: true, classification: "ASSESSMENT" },
  },
  {
    id: "assessment-link-only",
    email: email({
      fromName: "Northwind Labs Hiring Team",
      fromEmail: "no-reply@us.greenhouse-mail.io",
      subject: "Northwind Labs - next steps for your application",
      body: "Hi Sam, please use the link below to continue.",
      links: ["https://app.codesignal.com/invite/xyz"],
      snippet: "Hi Sam, please use the link below to continue. codesignal.com",
    }),
    expected: { relevant: true, classification: "ASSESSMENT" },
  },

  {
    // The platform sends for the employer and says so in its name.
    id: "assessment-platform-invitation",
    email: email({
      fromName: "HackerRank for NorthwindBank",
      fromEmail: "support@hackerrankforwork.com",
      subject:
        "Your HackerRank NorthwindBank – Software Engineer Program – Campus Hiring Invitation",
      body: "Hi Sam,\n\nNorthwindBank has invited you to take the Software Engineer Program test. You'll have 90 minutes once you begin.\n\nThis invite expires in 5 days.",
      snippet:
        "Hi Sam, NorthwindBank has invited you to take the Software Engineer Program test. Thank you for your interest in the position.",
    }),
    expected: {
      relevant: true,
      classification: "ASSESSMENT",
      companyName: "NorthwindBank",
    },
  },
  {
    // The assessment platform's own newsletter.
    id: "assessment-platform-marketing",
    email: email({
      fromName: "HackerRank",
      fromEmail: "news@hackerrank.com",
      subject: "Ace your next interview with these 5 challenges",
      body: "Practice the questions top companies ask in a technical interview.",
      labels: ["INBOX", "CATEGORY_PROMOTIONS"],
      hasListUnsubscribe: true,
    }),
    expected: { relevant: false },
  },

  // Interview requests and confirmations
  {
    id: "interview-request-availability",
    email: email({
      fromName: "Daniel Ortiz",
      fromEmail: "daniel@fabrikam.example",
      subject: "Fabrikam - Backend Engineer interview",
      body: "Hi Sam, thanks for applying! I'd like to set up a call to talk about the Backend Engineer role. Could you share your availability for next week?",
    }),
    expected: {
      relevant: true,
      classification: "INTERVIEW_REQUEST",
      confidence: [0.9, 0.9],
      companyName: "Fabrikam",
    },
  },
  {
    id: "interview-request-calendly",
    email: email({
      fromName: "Maya Chen",
      fromEmail: "maya@tailspin.example",
      subject: "Next steps with Tailspin",
      body: "Hi Sam, we loved your portfolio. Please grab a time that works for you here.",
      links: ["https://calendly.com/maya-tailspin/30min"],
    }),
    expected: { relevant: true, classification: "INTERVIEW_REQUEST" },
  },
  {
    id: "interview-request-technical",
    email: email({
      fromName: "Globex Talent",
      fromEmail: "talent@globex.example",
      subject: "Interview invitation - Site Reliability Engineer",
      body: "Hi Sam, we'd like to schedule a technical interview with two engineers from the team. Reply with a few times that work.",
    }),
    expected: { relevant: true, classification: "INTERVIEW_REQUEST" },
  },
  {
    id: "interview-confirmed-calendar",
    email: email({
      fromName: "Fabrikam Recruiting",
      fromEmail: "recruiting@fabrikam.example",
      subject: "Invitation: Fabrikam technical interview @ Thu Oct 15, 2pm",
      body: "You have been invited to the following event: Fabrikam technical interview with Priya Raman.",
      calendarStart: "2026-10-15T18:00:00.000Z",
    }),
    expected: { relevant: true, classification: "INTERVIEW_CONFIRMATION" },
  },
  {
    id: "interview-confirmed-text",
    email: email({
      fromName: "Northwind Labs Hiring Team",
      fromEmail: "no-reply@us.greenhouse-mail.io",
      subject: "Your interview with Northwind Labs is confirmed",
      body: "Hi Sam, your interview has been scheduled for Tuesday at 10am Pacific. You'll meet with the platform team.",
    }),
    expected: {
      relevant: true,
      classification: "INTERVIEW_CONFIRMATION",
      companyName: "Northwind Labs",
    },
  },
  {
    id: "interview-reschedule",
    email: email({
      fromName: "Daniel Ortiz",
      fromEmail: "daniel@fabrikam.example",
      subject: "Need to reschedule your interview",
      body: "Hi Sam, apologies, one of the interviewers is out sick. Could we reschedule your interview to Monday?",
    }),
    expected: { relevant: true, classification: "INTERVIEW_RESCHEDULE" },
  },

  // Progress
  {
    id: "next-round-final",
    email: email({
      fromName: "Maya Chen",
      fromEmail: "maya@tailspin.example",
      subject: "Great news from Tailspin",
      body: "Hi Sam, the team really enjoyed meeting you. We'd love to move you forward to the final round, a half-day with the design team.",
      // Maya is already a contact on the Tailspin application.
      knownContact: true,
    }),
    expected: { relevant: true, classification: "NEXT_ROUND" },
  },
  {
    id: "next-round-onsite",
    email: email({
      fromName: "Globex Talent",
      fromEmail: "talent@globex.example",
      subject: "Onsite interview at Globex",
      body: "Congratulations! You've been selected to advance to our onsite interview stage.",
    }),
    expected: { relevant: true, classification: "NEXT_ROUND" },
  },
  {
    id: "offer",
    email: email({
      fromName: "Priya Raman",
      fromEmail: "priya@fabrikam.example",
      subject: "Your offer from Fabrikam",
      body: "Hi Sam, I'm thrilled to share that we are pleased to extend you an offer for the Backend Engineer, Payments role. Your offer letter is attached.",
    }),
    expected: {
      relevant: true,
      classification: "OFFER",
      confidence: [0.9, 0.9],
    },
  },
  {
    id: "withdrawal",
    email: email({
      fromName: "Contoso Careers",
      fromEmail: "contoso@myworkday.com",
      subject: "Application withdrawn",
      body: "Your application has been withdrawn for the Data Analyst position at Contoso.",
    }),
    expected: { relevant: true, classification: "WITHDRAWAL" },
  },
  {
    id: "recruiter-outreach",
    email: email({
      fromName: "Alex Kim",
      fromEmail: "alex.kim@initech.example",
      subject: "Senior Software Engineer role at Initech",
      body: "Hi Sam, I came across your profile and think you'd be a strong fit for a senior engineering position on our payments team. Open to learning more?",
    }),
    expected: {
      relevant: true,
      classification: "RECRUITER_CONTACT",
      confidence: [0.7, 0.7],
    },
  },
  {
    id: "mixed-rejection-and-interview",
    email: email({
      fromName: "Jordan Lee",
      fromEmail: "jordan@initech.example",
      subject: "About your application",
      body: "Hi Sam, unfortunately the backend role has been filled and we will not be moving forward with your application for it. That said, we'd like to schedule an interview for a related position on another team.",
    }),
    expected: {
      relevant: true,
      classification: "REJECTION",
      confidence: [0.6, 0.6],
    },
  },
  {
    id: "confirmation-mentions-offer-language",
    email: email({
      fromName: "Tailspin",
      fromEmail: "no-reply@ashbyhq.com",
      subject: "Application received",
      body: "Thanks for applying! About us: we offer competitive salaries, equity, and an offer of flexible hours. Our team will review your application.",
    }),
    // "offer of flexible hours" isn't an offer of employment.
    expected: { relevant: true, classification: "APPLICATION_CONFIRMATION" },
  },

  // Patterns from a real inbox (October 2026), with fictional companies.
  {
    id: "yello-applying-at",
    email: email({
      fromName: "Contoso Recruiting",
      fromEmail: "noreply@yello.co",
      subject: "Thanks for applying at Contoso",
      body: "Hi Sam, thanks for applying! Our campus team will review your materials and reach out about next steps.",
    }),
    expected: {
      relevant: true,
      classification: "APPLICATION_CONFIRMATION",
      companyName: "Contoso",
    },
  },
  {
    id: "workday-requisition",
    email: email({
      fromName: "Fabrikam",
      fromEmail: "fabrikam@myworkday.com",
      subject:
        "Application Received for R-2026-10442 Associate Software Engineer - Direct College Hire",
      body: "Thank you for applying. We have received your application and will be in touch.",
    }),
    expected: {
      relevant: true,
      classification: "APPLICATION_CONFIRMATION",
      companyName: "Fabrikam",
      jobTitle: "Associate Software Engineer - Direct College Hire",
    },
  },
  {
    id: "indeed-apply",
    email: email({
      fromName: "Indeed Apply",
      fromEmail: "indeedapply@indeed.com",
      subject: "Indeed Application: Junior Data Analyst",
      body: "Your application has been submitted to Northwind Labs. Good luck!",
    }),
    expected: {
      relevant: true,
      classification: "APPLICATION_CONFIRMATION",
      companyName: "Northwind Labs",
      jobTitle: "Junior Data Analyst",
    },
  },
  {
    id: "linkedin-sent-to-inc",
    email: email({
      fromName: "LinkedIn",
      fromEmail: "jobs-noreply@linkedin.com",
      subject: "Sam, your application was sent to Initech, Inc",
      body: "Your application was sent to Initech, Inc. Software Engineer, New Grad. Applied on LinkedIn.",
    }),
    expected: {
      relevant: true,
      classification: "APPLICATION_CONFIRMATION",
      companyName: "Initech",
    },
  },
  {
    id: "greenhouse-your-application-for",
    email: email({
      fromName: "Tailspin",
      fromEmail: "no-reply@us.greenhouse-mail.io",
      subject:
        "Your application for Software Engineer Intern 2027 (USA) at Tailspin",
      body: "Hi Sam, thank you for your interest in Tailspin! We wanted to let you know we received your application.",
    }),
    expected: {
      relevant: true,
      classification: "APPLICATION_CONFIRMATION",
      companyName: "Tailspin",
      jobTitle: "Software Engineer Intern 2027 (USA)",
    },
  },
  {
    id: "assessment-invite-image-heavy",
    email: email({
      fromName: "Contoso",
      fromEmail: "job@careers.contoso.example",
      subject:
        "Sam Lee, You're invited! Assessment for (General Hire) Software Engineer Intern - 2027 Summer - Contoso Early Careers",
      body: "Your impact starts here",
    }),
    expected: {
      relevant: true,
      classification: "ASSESSMENT",
      companyName: "Contoso",
      jobTitle: "Software Engineer Intern - 2027 Summer",
    },
  },
  {
    id: "application-for-the-company",
    email: email({
      fromName: "Globex",
      fromEmail: "careers@globex.example",
      subject: "Sam, we have received your application for Globex Partners!",
      body: "Thank you for your interest in a career at Globex Partners.",
    }),
    expected: {
      relevant: true,
      classification: "APPLICATION_CONFIRMATION",
      companyName: "Globex Partners",
      jobTitle: null,
    },
  },
  {
    id: "shl-skills-assessment",
    email: email({
      fromName: "Contoso",
      fromEmail: "noreply@shl.com",
      subject: "Action Required: Complete your Contoso skills assessment",
      body: "Hello Sam, please complete your skills assessment within 5 days.",
    }),
    expected: {
      relevant: true,
      classification: "ASSESSMENT",
      companyName: "Contoso",
    },
  },
  {
    id: "financial-aid-offer-letter",
    email: email({
      fromName: "Student Financial Services",
      fromEmail: "aid@university.example",
      subject: "Financial Aid Offer Letter",
      body: "Your financial aid offer letter for the coming year is ready to view. Review your offer in the student portal.",
    }),
    // Commercial words with no hiring sender: not read at all.
    expected: { relevant: false },
  },
  {
    id: "indeed-match-digest",
    email: email({
      fromName: "Indeed",
      fromEmail: "donotreply@match.indeed.com",
      subject: "Junior Software Engineer @ Contoso",
      body: "Contoso is hiring for a role that matches your profile. Apply now with your Indeed resume.",
    }),
    expected: { relevant: false },
  },
  {
    id: "linkedin-job-alert",
    email: email({
      fromName: "LinkedIn Job Alerts",
      fromEmail: "jobalerts-noreply@linkedin.com",
      subject: "Software Engineer at Fabrikam and 12 more",
      body: "Your job alert for software engineer in New York. Fabrikam: Software Engineer, New York, NY. Apply with your profile.",
      hasListUnsubscribe: true,
    }),
    expected: { relevant: false },
  },
  {
    id: "card-offers-waiting",
    email: email({
      fromName: "Bank",
      fromEmail: "offers@mail.bank.example",
      subject: "Sam: you may have offers waiting for you",
      body: "See which credit card offers you're pre-approved for. Checking won't affect your credit score.",
    }),
    expected: { relevant: false },
  },
  {
    id: "school-admissions-thanks",
    email: email({
      fromName: "Office of Admissions",
      fromEmail: "admissions@city.example.edu",
      subject: "Thank you for applying to City College",
      body: "We have received your application for admission. Check your applicant portal for next steps.",
    }),
    expected: { relevant: false },
  },
  {
    id: "quora-digest-position",
    email: email({
      fromName: "Quora Digest",
      fromEmail: "digest-noreply@quora.com",
      subject:
        "Is it ok to ask your manager about their position on remote work?",
      body: "Top answer: it depends on your role and the position your company takes. Read more answers.",
      hasListUnsubscribe: true,
    }),
    expected: { relevant: true, classification: "UNKNOWN" },
  },

  {
    id: "adp-hr-team-at",
    email: email({
      fromName: null,
      fromEmail: "noreply@adp.com",
      subject: "Thank you for your application, Sam",
      body: "Disclaimer: This email has been sent by the HR team at Northwind Credit Union using ADP services. Dear Sam, Thank you for taking the time to submit your application for the Desktop Technician Level 2 position.",
    }),
    expected: {
      relevant: true,
      classification: "APPLICATION_CONFIRMATION",
      companyName: "Northwind Credit Union",
      jobTitle: "Desktop Technician Level 2",
    },
  },
  {
    id: "lowercase-brand",
    email: email({
      fromEmail: "notifications@careerparcel.com",
      subject: "fabrikamtech: Application",
      body: "Hi Sam, Thank you for applying to fabrikamtech. We appreciate your interest in joining us. Your application has been received and will be reviewed shortly.",
    }),
    expected: {
      relevant: true,
      classification: "APPLICATION_CONFIRMATION",
      companyName: "fabrikamtech",
    },
  },
  {
    id: "workday-tenant-sender",
    email: email({
      fromEmail: "contosoair@myworkday.com",
      subject: "Thank You for Applying",
      body: "Hello, Thank you for your application! We've received your information for the position of Fullstack Software Engineer Intern (Undergraduate) Our Recruiting Team is currently reviewing your profile.",
    }),
    expected: {
      relevant: true,
      classification: "APPLICATION_CONFIRMATION",
      companyName: "Contosoair",
      jobTitle: "Fullstack Software Engineer Intern (Undergraduate)",
    },
  },
  {
    id: "early-careers-positions",
    email: email({
      fromName: "Contoso",
      fromEmail: "careers@contoso.example",
      subject: "Update from Contoso Early Careers positions",
      body: "Thank you for your interest in Contoso Early Careers positions. Unfortunately, we will not be moving forward with your application.",
    }),
    expected: {
      relevant: true,
      classification: "REJECTION",
      companyName: "Contoso",
    },
  },

  {
    id: "platform-signs-its-own-name",
    email: email({
      fromName: "SHL",
      fromEmail: "noreply@shl.com",
      subject: "Reminder: Complete your Contoso skills assessment",
      body: "Hello Sam, this is a reminder to complete your skills assessment for Contoso.",
    }),
    expected: {
      relevant: true,
      classification: "ASSESSMENT",
      companyName: "Contoso",
    },
  },
  {
    id: "workday-notification-suffix",
    email: email({
      fromName: "Fabrikam University Workday Notification",
      fromEmail: "fabrikam@myworkday.com",
      subject: "Update on Your Application",
      body: "Thank you for your interest. Unfortunately, we have decided to move forward with other candidates.",
    }),
    expected: {
      relevant: true,
      classification: "REJECTION",
      companyName: "Fabrikam University",
    },
  },

  // Not job applications
  {
    id: "linkedin-job-alert",
    email: email({
      fromName: "LinkedIn Job Alerts",
      fromEmail: "jobalerts-noreply@linkedin.com",
      subject: "30+ new jobs for Software Engineer",
      body: "Jobs you may be interested in: Software Engineer at Initech, Backend Engineer at Globex. Apply now.",
      labels: ["CATEGORY_PROMOTIONS"],
      hasListUnsubscribe: true,
    }),
    expected: { relevant: false },
  },
  {
    id: "indeed-digest",
    email: email({
      fromName: "Indeed",
      fromEmail: "alert@indeed.com",
      subject: "Job alert: Data Analyst roles near you",
      body: "Recommended for you: 12 new Data Analyst positions this week.",
      labels: ["CATEGORY_PROMOTIONS"],
      hasListUnsubscribe: true,
    }),
    expected: { relevant: false },
  },
  {
    id: "product-newsletter",
    email: email({
      fromName: "Fabrikam",
      fromEmail: "news@fabrikam.example",
      subject: "Introducing Fabrikam Pay 2.0",
      body: "Our biggest launch yet. Read the announcement and try it free for 30 days.",
      labels: ["CATEGORY_PROMOTIONS"],
      hasListUnsubscribe: true,
    }),
    expected: { relevant: false },
  },
  {
    id: "retail-offer",
    email: email({
      fromName: "Shop Co",
      fromEmail: "deals@shop.example",
      subject: "A special offer for you: 20% off",
      body: "Don't miss our weekend offer on everything in store.",
      labels: ["CATEGORY_PROMOTIONS"],
      hasListUnsubscribe: true,
    }),
    expected: { relevant: false },
  },
  {
    id: "github-role-notification",
    email: email({
      fromName: "GitHub",
      fromEmail: "notifications@github.com",
      subject: "Your role in the acme organization changed",
      body: "You are now an owner of the acme organization.",
    }),
    expected: { relevant: false },
  },
  {
    id: "airline-take-home-promo",
    email: email({
      fromName: "SkyMiles",
      fromEmail: "offers@mail.airline.example",
      subject: "Exclusive offers from our members' choice finalists",
      body: "Take home a prize: see the winners and finalists and enjoy partner offers.",
      labels: ["CATEGORY_PROMOTIONS"],
      hasListUnsubscribe: true,
    }),
    expected: { relevant: false },
  },
  {
    id: "jobright-match-alert",
    email: email({
      fromName: "Jobright",
      fromEmail: "alerts@jobright.ai",
      subject:
        "Contoso just posted a 94% match Software Engineer Intern role 20 minutes ago",
      body: "Apply directly from this email. Your match score is based on your resume.",
      labels: ["CATEGORY_UPDATES"],
      hasListUnsubscribe: true,
    }),
    expected: { relevant: false },
  },
  {
    id: "linkedin-is-hiring",
    email: email({
      fromName: "LinkedIn",
      fromEmail: "jobs-listings@linkedin.com",
      subject: "Northwind Labs is hiring a Software Engineer",
      body: "See this role and 12 more jobs that match your preferences.",
      hasListUnsubscribe: true,
    }),
    expected: { relevant: false },
  },
  {
    id: "personal-dinner",
    email: email({
      fromName: "Riley",
      fromEmail: "riley@gmail.com",
      subject: "Dinner on Friday?",
      body: "Hey! Are you free Friday night? Let's try that new place.",
      labels: ["INBOX", "CATEGORY_PERSONAL"],
    }),
    expected: { relevant: false },
  },

  // Shapes that were once filed under the wrong name, or weren't jobs
  {
    // The company ends where the sentence carries on.
    id: "company-then-and",
    email: email({
      fromName: "Wingtip Talent Acquisition",
      fromEmail: "do_not_reply@wingtip.example",
      subject:
        "Application Received! Thanks for applying to the Software Engineer 1 Role at Wingtip",
      body: "Hi Sam,\n\nThank you for your interest in Wingtip and for taking the time to apply. We have received your application.",
    }),
    expected: {
      relevant: true,
      classification: "APPLICATION_CONFIRMATION",
      companyName: "Wingtip",
    },
  },
  {
    id: "company-with-and",
    email: email({
      fromName: "Fabrikam and Sons",
      fromEmail: "no-reply@us.greenhouse-mail.io",
      subject: "Thank you for applying to Fabrikam and Sons",
      body: "Hi Sam, we've received your application.",
    }),
    expected: {
      relevant: true,
      classification: "APPLICATION_CONFIRMATION",
      companyName: "Fabrikam and Sons",
    },
  },
  {
    // A no-break space after "to", and an address for a name.
    id: "sender-name-is-an-address",
    email: email({
      fromName: "wtpcareers@people.wtp.example",
      fromEmail: "wtpcareers@people.wtp.example",
      subject:
        "Thank You for Applying to Wingtip - 70012 - Associate, Full-Stack Engineer",
      body: "Dear Sam, we have received your application and will review it.",
    }),
    expected: {
      relevant: true,
      classification: "APPLICATION_CONFIRMATION",
      companyName: "Wingtip",
    },
  },
  {
    id: "sender-address-with-employer",
    email: email({
      fromName:
        "noreply@hr1.northwind.example (Northwind Transit Authority) via Talemetry",
      fromEmail: "mailer@transactional.talemetryservice.com",
      subject:
        "Your Application for Application Developer Levels 1-5 at the Northwind Transit Authority",
      body: "Thank you for applying. We have received your application.",
    }),
    expected: {
      relevant: true,
      classification: "APPLICATION_CONFIRMATION",
      companyName: "Northwind Transit Authority",
      jobTitle: "Application Developer Levels 1-5",
    },
  },
  {
    id: "workday-system-sender",
    email: email({
      fromName: "WorkdaySystemDoNotReply",
      fromEmail: "fabrikam@myworkday.com",
      subject: "Your Application",
      body: "Dear Sam, thank you for applying. We have received your application and will be in touch.",
    }),
    expected: {
      relevant: true,
      classification: "APPLICATION_CONFIRMATION",
      companyName: "Fabrikam",
    },
  },
  {
    // The recruiter's name is on it; the employer is in the subject.
    id: "assessment-sent-by-a-person",
    email: email({
      fromName: "Jordan Lee",
      fromEmail: "noreply@mail.modernhire.com",
      subject:
        "You are invited to complete an online assessment with Contoso Networks, Inc.",
      body: "Hi Sam, please complete your On-Demand assessment.",
    }),
    expected: {
      relevant: true,
      classification: "ASSESSMENT",
      companyName: "Contoso Networks",
    },
  },
  {
    id: "assessment-employer-first",
    email: email({
      fromName: "HireVue Invitation",
      fromEmail: "noreply@mail.modernhire.com",
      subject: "Contoso Networks, Inc. IT Software Engineer assessment",
      body: "Hi Sam, complete your On-Demand assessment for the IT Software Engineer opportunity.",
    }),
    expected: {
      relevant: true,
      classification: "ASSESSMENT",
      companyName: "Contoso Networks",
      jobTitle: "IT Software Engineer",
    },
  },
  {
    id: "assessment-final-reminder",
    email: email({
      fromName: "CodeSignal",
      fromEmail: "no-reply@codesignal.com",
      subject: "Final Reminder: Your Tailspin coding assessment expires soon!",
      body: "Your assessment expires in 24 hours.",
    }),
    expected: {
      relevant: true,
      classification: "ASSESSMENT",
      companyName: "Tailspin",
    },
  },
  {
    id: "assessment-general-coding",
    email: email({
      fromName: "CodeSignal",
      fromEmail: "no-reply@codesignal.com",
      subject:
        "Reminder: Sam, don't forget to complete your Tailspin General Coding Assessment result on CodeSignal",
      body: "Your result is still waiting to be shared.",
    }),
    expected: {
      relevant: true,
      classification: "ASSESSMENT",
      companyName: "Tailspin",
    },
  },
  {
    id: "assessment-is-waiting",
    email: email({
      fromName: "CodeSignal",
      fromEmail: "no-reply@codesignal.com",
      subject:
        "Final Reminder for Sam: Tailspin is waiting for your result on CodeSignal",
      body: "Your coding assessment is not complete yet.",
    }),
    expected: {
      relevant: true,
      classification: "ASSESSMENT",
      companyName: "Tailspin",
    },
  },
  {
    id: "assessment-next-steps-for",
    email: email({
      fromName: "Criteria",
      fromEmail: "do-not-reply@criteriacorp.com",
      subject: "Reminder: Complete the Next Steps for Northwind Labs Inc.",
      body: "Hi Sam, you still have an assessment to finish.",
    }),
    expected: {
      relevant: true,
      classification: "ASSESSMENT",
      companyName: "Northwind Labs",
    },
  },
  {
    id: "assessment-invites-you",
    email: email({
      fromName: "WTC Campus Recruiting Team",
      fromEmail: "do-not-reply@criteriacorp.com",
      subject:
        "WTC invites you to complete a Criteria Assessment - Associate Engineer",
      body: "Next Steps: your assessment is ready.",
    }),
    expected: {
      relevant: true,
      classification: "ASSESSMENT",
      companyName: "WTC",
    },
  },
  {
    id: "assessment-group-invites-you",
    email: email({
      fromName: "Codility",
      fromEmail: "no-reply@codility.com",
      subject:
        "Reminder: Northwind Exchange Group invites you to complete a Codility assessment",
      body: "Hi Sam, your assessment is still open.",
    }),
    expected: {
      relevant: true,
      classification: "ASSESSMENT",
      companyName: "Northwind Exchange Group",
    },
  },
  {
    id: "invitation-after-a-name",
    email: email({
      fromName: "Wingtip via Hireflix",
      fromEmail: "users@hireflix.com",
      subject: "Sam Carter - Wingtip invites you to a coding challenge",
      body: "Hi Sam, your coding challenge for the role is ready.",
    }),
    expected: {
      relevant: true,
      classification: "ASSESSMENT",
      companyName: "Wingtip",
    },
  },
  {
    id: "company-with-a-dot",
    email: email({
      fromName: null,
      fromEmail: "no-reply@us.greenhouse-mail.io",
      subject: "Thank you for applying to Tailspin.Cloud",
      body: "We have received your application.",
    }),
    expected: {
      relevant: true,
      classification: "APPLICATION_CONFIRMATION",
      companyName: "Tailspin.Cloud",
    },
  },
  {
    id: "rejection-named-in-subject",
    email: email({
      fromName: null,
      fromEmail: "no-reply@getwingtip.example",
      subject: "Wingtip Health Application Follow Up",
      body: "Hi Sam, thank you for your time. We have decided to move forward with other candidates.",
    }),
    expected: {
      relevant: true,
      classification: "REJECTION",
      companyName: "Wingtip Health",
    },
  },
  {
    // The city's housing lottery takes "applications" too.
    id: "housing-lottery",
    email: email({
      fromName: null,
      fromEmail: "hcnotifications@hpd.nyc.gov",
      subject:
        "Your Application for 12 Example Street Apartments Has Been Submitted",
      body: "Thank you for applying. Your application has been submitted.",
    }),
    expected: { relevant: false },
  },
  {
    id: "training-program-admissions",
    email: email({
      fromName: "Contoso Academy Admissions",
      fromEmail: "admissions@contoso.example",
      subject: "Your spring application is in. One step left",
      body: "Thank you for applying to our spring courses. Complete your placement assessment.",
    }),
    expected: { relevant: false },
  },
  {
    id: "placement-assessment",
    email: email({
      fromName: "Contoso Academy",
      fromEmail: "support@hackerrankforwork.com",
      subject: "Thanks for taking the Contoso Academy Placement Assessment",
      body: "You have completed the assessment.",
    }),
    expected: { relevant: false },
  },
  {
    id: "support-ticket",
    email: email({
      fromName: "Codility Support",
      fromEmail: "support@codility.com",
      subject:
        "#codility-12345 - Ticket Received - Duplicate Northwind Assessment Invitations",
      body: "We have received your request about your assessment.",
    }),
    expected: { relevant: false },
  },
  {
    // Another tracker, repeating applications the employer confirmed itself.
    id: "another-tracker",
    email: email({
      fromName: "Seekr",
      fromEmail: "seekr@projectbasta.com",
      subject: "Application tracked ✅ Ready for the next step?",
      body: "You applied for the Software Engineer Intern role at Tailspin. Track your application and interview.",
    }),
    expected: { relevant: false },
  },
  {
    id: "gig-marketplace-application",
    email: email({
      fromName: "Mercor",
      fromEmail: "no-reply@mercor.com",
      subject: "Application Submitted - Quality Analyst on Mercor",
      body: "Thank you for applying. We have received your application and will review it.",
    }),
    expected: { relevant: false },
  },
  {
    id: "gig-marketplace-interview",
    email: email({
      fromName: "micro1",
      fromEmail: "team@micro1.ai",
      subject: "Your micro1 interview is pending",
      body: "Complete your interview to stay in consideration for the Software Engineer application.",
    }),
    expected: { relevant: false },
  },
  {
    id: "training-program-saved-as-contact",
    email: email({
      fromName: "CodePath",
      fromEmail: "admissions@codepath.org",
      subject: "Web Development: Your Next Step is Here",
      body: "Your application is in. Now it's time to complete your placement assessment.",
      knownContact: true,
    }),
    expected: { relevant: false },
  },
];
