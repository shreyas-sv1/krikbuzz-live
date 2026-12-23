export const bengaluruPlayers = [
  "Rohan Sharma",
  "Arjun Rao",
  "Karan Patel",
  "Vikram Singh",
  "Aditya Kumar",
  "Manish Gowda",
  "Sanjay Desai",
  "Rahul Shetty",
  "Nikhil Verma",
  "Varun Joshi",
  "Akash Reddy"
];

export const mumbaiPlayers = [
  "Aryan Mehta",
  "Dev Shah",
  "Ishaan Kapoor",
  "Vivek Nair",
  "Rishi Kulkarni",
  "Sameer Joshi",
  "Harish Yadav",
  "Yash Thakur",
  "Kunal Patil",
  "Naveen Iyer",
  "Pranav Rao"
];

export function getBattingPlayers(innings: number) {
  return innings === 1
    ? bengaluruPlayers
    : mumbaiPlayers;
}

export function getBowler(
  innings: number,
  overNumber: number
) {
  const bowlingTeam = innings === 1
    ? mumbaiPlayers
    : bengaluruPlayers;

  const bowlers = bowlingTeam.slice(6);

  return bowlers[(overNumber - 1) % bowlers.length];
}