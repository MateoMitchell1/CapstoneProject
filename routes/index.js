const express = require('express');
const router = express.Router();
const path = require('path');
const { getZoneByDate, getUpcomingPickups } = require('../scheduleLogic');

const streets = require('../data/streets.json');

// User search function
function findStreet(query) {
    // Clean input and return the closest partial match
    const q = query.trim().toUpperCase();
    return streets.find(s => s.street.includes(q) || q.includes(s.street));
}

// Suggestion for search
router.get('/suggest', (req, res) => {
    // Clean query and return all potential matches for easier searching
    const q = req.query.q.trim().toUpperCase();
    const matches = streets.filter(s => s.street.includes(q)).map(s => s.street);
    res.json(matches);
});

// Base page
router.get('/', (req, res) => {
    // Pull address from cookie
    const savedAddress = req.cookies.address || null;
    // Set address as the searched address OR the address saved in the cookie
    const address = req.query.address || savedAddress;

    // Initialize today and tomorrow as date objects
    const today = new Date();
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);

    // Display pickup info for today
    const todayInfo = {
        date: today.toLocaleDateString('en-CA', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }),
        zone: getZoneByDate(today)
    };

    // Display pickup info for tomorrow
    const tomorrowInfo = {
        date: tomorrow.toLocaleDateString('en-CA', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }),
        zone: getZoneByDate(tomorrow)
    };

    let result = null;

    // When an address is searched:
    if (address) {
        // Return the first partial match...
        const street = findStreet(address);
        if (street) {
            // Save the searched address to a cookie, stored for a year...
            res.cookie('address', address, { maxAge: 365 * 24 * 60 * 60 * 1000 });
            // Set the result.
            result = {
                streetName: street.street,
                zone: street.zone,
                pickups: getUpcomingPickups(street.zone)
            };
        }
    } 
    res.render('index', { today: todayInfo, tomorrow: tomorrowInfo, savedAddress: address, result });
});

// Clear the saved address from the cookie and refresh
router.get('/clear', (req, res) => {
    res.clearCookie('address');
    res.redirect('/');
});

module.exports = router;