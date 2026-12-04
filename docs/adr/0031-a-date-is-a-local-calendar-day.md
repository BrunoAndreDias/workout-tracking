# A date is a local calendar day, turned into a Date at midday

An `IsoDate` is the local calendar date, which is the date the app calls today. `fromIsoDate` turns it into a `Date` at local midday, so adding days never lands on a daylight-saving hour and slips to the day before or after.

Block, week and Exercise Run math asks `mondayOf` for every session on every render, so it keeps each answer in a map and works out each date once.
