const config = require('./data/config.json');

// Parse date strings as local time instead of UTC to avoid timezone offset issues
function parseDate(str) {
    const [y, m, d] = str.split('-').map(Number);
    return new Date(y, m - 1, d);
}

const statHolidays = new Set(config.statutoryHolidays);
const recyclingStart = parseDate(config.recyclingStart);

// Check if a date is a stat holiday:
// True if today's date is in the config file as a stat holiday.
function isStat(date) {
    return statHolidays.has(toDateString(date));
}

// Check if a date is a weekend:
// True if .getDay returns 0 for Sunday or 6 for Saturday. 
function isWeekend(date) {
    const day = date.getDay();
    return day === 0 || day === 6;
}

// Format date as YYYY-MM-DD for comparison
function toDateString(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

// Add days to a date without changing the original
function addDays(date, n) {
    const d = new Date(date);
    d.setDate(d.getDate() + n);
    return d;
}

// Given an expected pickup date and the previous pickup date,
// calculate the actual pickup date accounting for stat holidays and weekends
function calculateActualPickup(expected, previous) {
    // Count stat holidays between day after previous pickup up to and including the expected pickup date
    let pushDays = 0;
    // Set windowStart:
    // If theres a previous pickup, start at the day after. Otherwise start at the expected pickup date. 
    const windowStart = previous ? addDays(previous, 1) : expected;

    // Start a cursor at windowStart
    let cursor = new Date(windowStart);
    // Walk forward until we hit the expected pickup date
    while (cursor <= expected) {
        // If that day is a stat, increment the push counter by 1
        if (isStat(cursor)) pushDays++;
        // Move the cursor forward and repeat
        cursor = addDays(cursor, 1);
    }

    // Push expected date forward by number of stats
    let actual = addDays(expected, pushDays);

    // If it lands on a weekend:
    if (isWeekend(actual)) {
        // And its Saturday, return 2 days until monday. Otherwise return 1. 
        const daysUntilMonday = actual.getDay() === 6 ? 2 : 1;
        // Push forward through the weekend
        actual = addDays(actual, daysUntilMonday);
    }

    // If it lands on a stat:
    while (isStat(actual)) {
        // Push forward 1 day...
        actual = addDays(actual, 1);
        // If it then lands on a weekend...
        if (isWeekend(actual)) {
            // Return 2 days to Monday for Saturday and 1 for Sunday again. 
            const daysUntilMonday = actual.getDay() === 6 ? 2 : 1;
            // Push forward through the weekend. 
            actual = addDays(actual, daysUntilMonday);
        }
    }
    return actual;
}

// Generate all pickup dates for a zone for the entire year
function generatePickups(zone) {
    // Get the zone start dates and the last day of the year
    const startDate = parseDate(config.zoneStartDates[zone]);
    const endOfYear = new Date(startDate.getFullYear(), 11, 31);

    // Initialize empty array for pickup objects
    const pickups = [];
    // Set the first pickup date to the zone's start date
    let expected = new Date(startDate);
    // No previous pickups before the first loop
    let previous = null;
    // Track recycling week independently
    let recyclingCount = 0;

    // Go week by week until the end of the year
    while (expected <= endOfYear) {
        // Calculate the actual pickup date accounting for stats and weekends
        const actual = calculateActualPickup(expected, previous);

        let recyclingType = null;
        // If the pickup date is after or on the recycling start date:
        if (expected >= recyclingStart) {
            // Calculate how many days the pickup was pushed forward by stat holidays + weekends...
            const daysPushed = Math.round((actual - expected) / (24 * 60 * 60 * 1000));
            // If it was pushed 3 or more days, a full recycling week was skipped:
            // Increment the counter an extra time to account for the skipped week.
            if (daysPushed >= 3) recyclingCount++;
            // Even weeks are fibres, off weeks are containers
            recyclingType = recyclingCount % 2 === 0 ? 'Fibres' : 'Containers';
            // Increment the counter for the next pickup
            recyclingCount++
        }

        // Add the remaining pickups that fall within the year
        if (actual <= endOfYear) {
            pickups.push({
                date: actual,
                recyclingType
            });
        }

        // Store the actual date as previous so the next loop starts at the right place
        previous = actual;
        // Add 7 days to the actual date so stat pushes stack over the year
        expected = addDays(actual, 7);
    }
    return pickups;
}

// Return which zone is being picked up on a given date
function getZoneByDate(date) {
    const dateStr = toDateString(date);
    // Check each zone's pickups for a date match...
    for (let zone = 1; zone <= 5; zone++) {
        const pickups = generatePickups(zone);
        // If any zones match that date, return that zone number.
        if (pickups.some(p => toDateString(p.date) === dateStr)) {
            return zone;
        }
    }
    // Otherwise return null for no pickup
    return null;
}

// Return all remaining pickups for a zone from today onwards
function getUpcomingPickups(zone) {
    const today = new Date();
    // Set to midnight so time of day doesn't throw anything off...
    today.setHours(0, 0, 0, 0);

    // Generate all pickups for a zone
    const allPickups = generatePickups(zone);

    return allPickups
    // Filter out past pickups
    .filter(p => p.date >= today)
    // Format remaining dates for display
    .map(p => ({
        date: p.date.toLocaleDateString('en-CA', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }),
        recyclingType: p.recyclingType
    }));
}

module.exports = { getZoneByDate, getUpcomingPickups };