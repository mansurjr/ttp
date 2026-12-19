// Text for sign-in, sign-up and the account menu (spec F2). Short sentences for a student with IELTS 5.5 (spec 3.4).

export const authText = {
  meta: {
    signIn: "Sign in | TopTierPrep AI",
    signUp: "Create account | TopTierPrep AI",
  },
  brand: {
    eyebrow: "TopTierPrep AI",
    headline: "Your plan, safe on every device.",
    points: [
      "Your matches, real costs and next best move stay in your account.",
      "Started with the demo or a plan? Create an account and keep it.",
      "We never send your email to the AI.",
    ],
  },
  tabs: {
    label: "Sign in or create an account",
    signIn: "Sign in",
    signUp: "Create account",
  },
  signIn: {
    title: "Welcome back",
    intro: "Sign in to open your plan.",
    submit: "Sign in",
    pending: "Signing in...",
    switchPrompt: "New here?",
    switchLink: "Create an account",
  },
  signUp: {
    title: "Create your account",
    intro: "Save your plan and open it on any device.",
    keepPlan: "The plan you started on this device moves into your new account.",
    submit: "Create account",
    pending: "Creating account...",
    switchPrompt: "Already have an account?",
    switchLink: "Sign in",
  },
  fields: {
    email: "Email",
    emailPlaceholder: "name@example.com",
    password: "Password",
    passwordHint: (min: number) => `At least ${min} characters.`,
    firstName: "First name (optional)",
    showPassword: "Show password",
    hidePassword: "Hide password",
  },
  google: {
    button: "Continue with Google",
    pending: "Opening Google...",
    or: "or",
    // A Google sign-in goes to the account for that Gmail (an existing one or a new one), never to this device's
    // demo or "Build my plan" user, because manual identity linking is off on the sign-in server.
    newAccountNote: "With Google, the plan on this device does not move to your account. To keep it, use your email and a password.",
  },
  errors: {
    emailRequired: "Enter your email.",
    emailInvalid: "Enter a valid email, like name@example.com.",
    passwordRequired: "Enter your password.",
    passwordShort: (min: number) => `Use at least ${min} characters.`,
    passwordLong: (max: number) => `Use at most ${max} characters.`,
    firstNameLong: (max: number) => `Use at most ${max} letters.`,
    // Mapped from the sign-in server's error codes. Never its raw text (spec 7.5).
    wrongCredentials: "The email or password is not right. Check them and try again.",
    emailUsed: "This email already has an account. Sign in instead.",
    weakPassword: "This password is too easy to guess. Use a longer one.",
    tooManyTries: "Too many tries. Wait a few minutes and try again.",
    emailNotConfirmed: "Confirm your email first, then sign in.",
    confirmEmail: "Check your email and confirm your account. Then sign in.",
    signUpClosed: "New accounts are closed right now. Try again later.",
    oauth: "Google sign-in did not finish. Try again or use your email.",
    confirm: "This confirmation link does not work any more. Sign in, or sign up again to get a new link.",
    googleOff: "Google sign-in is not ready yet. Use your email.",
    generic: "Something went wrong. Your data is safe. Try again.",
  },
  account: {
    menuLabel: "Account menu",
    signIn: "Sign in",
    signedInAs: "Signed in as",
    myPlan: "My plan",
    account: "Account and emails",
    signOut: "Sign out",
    signingOut: "Signing out...",
  },
};
