# Weighted Problems Support

The resolver now supports weighted problems where each problem can have different point values.

## Changes Made

### 1. fetch_submission.py
- Now fetches problem points from the Judgels API
- Adds `problem_weights` field to the output JSON
- Falls back to 100 points per problem if API doesn't provide weights

### 2. hiho-resolver.js
- Constructor now accepts `problem_weights` parameter
- Score calculations use problem weights instead of always adding 1
- Defaults to 1 point per problem (ICPC style) if no weights provided

### 3. main.js
- Passes `problem_weights` from JSON data to Resolver
- Animation updates use weighted scores

## Usage

### Fetching from Judgels (Automatic)

```bash
cd parser
python3 fetch_submission.py <contestJID>
```

The script will:
1. Fetch submissions from Judgels API
2. Try to get problem points from the contest
3. Generate `contest-data.json` with problem weights

### Manual JSON Format

If you're creating contest data manually, add the `problem_weights` field:

```json
{
  "problem_count": 5,
  "problem_weights": {
    "1": 100,
    "2": 150,
    "3": 200,
    "4": 250,
    "5": 300
  },
  "solutions": { ... },
  "users": { ... }
}
```

### Default Behavior

If `problem_weights` is not provided or empty, the resolver defaults to ICPC-style scoring (1 point per problem).

## Setting Problem Points Manually

If the Judgels API doesn't provide problem points, you can:

1. **Edit the generated JSON**: After running `fetch_submission.py`, edit `contest-data.json` and add/modify the `problem_weights` section:
   ```json
   "problem_weights": {
     "1": 50,
     "2": 100,
     "3": 150,
     "4": 200,
     "5": 250
   }
   ```

2. **Modify the script**: In `fetch_submission.py`, change the default points value:
   ```python
   ret[k] = {
       "index": ord(api_resp["problemAliasesMap"][k]) - ord('A') + 1,
       "points": 100  # Change this default value
   }
   ```

## Scoring Example

With problem weights:
- Problem A: 100 points
- Problem B: 150 points  
- Problem C: 200 points

Team solves A and C:
- **Score**: 100 + 200 = **300 points**
- **Penalty**: Sum of time penalties for both problems

Without problem weights (ICPC style):
- Team solves A and C:
- **Score**: 1 + 1 = **2 problems**
- **Penalty**: Sum of time penalties
