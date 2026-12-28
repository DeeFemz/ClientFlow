function matchesCommand(text,query) {
  const words=String(query).trim().toLowerCase().split(/\s+/).filter(Boolean);
  const haystack=String(text).toLowerCase();
  return words.every(word=>haystack.includes(word));
}
module.exports={matchesCommand};

