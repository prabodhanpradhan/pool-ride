export type FaqItem = { question: string; answer: string };

export const FAQ: FaqItem[] = [
  {
    question: 'How do I book a carpool ride?',
    answer:
      'Enter where you are leaving from, where you are going, the date and how many seats you need. Pick a ride from the results, check the driver and the car, choose your seats and tap Book. Bookings are confirmed instantly when seats are free.',
  },
  {
    question: 'How do I publish a ride?',
    answer:
      'Tap "Publish a ride", choose your pickup and drop-off, the date and time, the car you are driving, how many passengers you can take and the price per seat. Your ride goes live straight away and passengers can book it.',
  },
  {
    question: 'How do I cancel?',
    answer:
      'Open "Your rides". Passengers can cancel a booking at any time before departure and the seats are released for others. Drivers can cancel a ride, which also cancels every booking on it, so please cancel as early as you can.',
  },
  {
    question: 'How much does a ride cost?',
    answer:
      'Drivers set the price per seat to share fuel and toll costs, not to make a profit. When you publish, we suggest a fair price based on the distance. Passengers pay the driver directly, by cash or UPI, when they meet.',
  },
  {
    question: 'How do I contact my driver or passengers?',
    answer:
      "Once a booking is confirmed, the passenger can see the driver's phone number on the ride page and the driver can see the passenger's number in \"Your rides\". Phone numbers are never shown in search results.",
  },
  {
    question: 'What are the benefits of carpooling?',
    answer:
      'Carpooling is usually cheaper than travelling alone, especially on longer journeys. Sharing a car also means fewer vehicles on the road, less traffic and lower emissions, and the trip is often more fun with company.',
  },
];
