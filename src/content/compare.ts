// Text for "How it compares" on the university page: one university next to the median and average.
export const compareText = {
  title: "How it compares",
  tip: (count: number) =>
    `Compared with ${count.toLocaleString("en-US")} universities in our list. Most of them are in the United States (College Scorecard data).`,
  thisOne: "This university",
  median: "Median",
  average: "Average",
  you: "You",
  sat: { title: "SAT, middle 50% of admitted students", tip: "The blue bar is the range of the middle half of admitted students. The grey line is the median across our list." },
  tuition: { title: "Tuition per year", tip: "Tuition and required fees, in US dollars. Other currencies use the official rate." },
  admit: { title: "Acceptance rate", tip: "The published rate for all applicants. It is not your chance of admission." },
  notPublished: "Not published",
  medianLine: (value: string) => `Median ${value}`,
  youLine: (value: string) => `You ${value}`,
};
