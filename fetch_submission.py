import csv
import json
import os
import requests
import sys
import yaml
from colorama import Fore
from colorama import Style

JUDGELS_SUPERADMIN_KEY = "jophiel_superadminCreator_initialPassword"
# Read configuration file
CONFIG_DIR = os.path.dirname(os.path.realpath(__file__))
CONFIG_FILE = os.path.join(CONFIG_DIR, "env.yml")
with open(CONFIG_FILE) as cfg_file:
    CONFIG = yaml.full_load(cfg_file)

URIEL_BASE = "{0}://{1}".format(CONFIG["judgels_scheme"], CONFIG["uriel_url"])
JOPHIEL_BASE = "{0}://{1}".format(CONFIG["judgels_scheme"], CONFIG["jophiel_url"])

HEADERS = {'Content-type': 'application/json', 'Accept': '*/*'}
URIEL_URL = {
    "subm"    : "/api/v2/contests/submissions/programming/?contestJid={contestJid}&page={page}",
    "setting" : "/api/v2/contests/{contestJid}",
    "problems": "/api/v2/contests/{contestJid}/problems",
    "contestants": "/api/v2/contests/{contestJid}/contestants"
}


def get_auth_token(username, passwd):
    global HEADERS
    login_url = JOPHIEL_BASE + "/api/v2/session/login"
    req_body = { "usernameOrEmail" : username, "password" : passwd }

    print(f"Authenticating to: {login_url}")
    response = requests.post(login_url, json.dumps(req_body), headers=HEADERS)
    
    try:
        api_resp = response.json()
    except:
        print(f"{Fore.RED}Error: Failed to parse JSON response{Style.RESET_ALL}")
        print(f"Status code: {response.status_code}")
        print(f"Response text: {response.text}")
        sys.exit(1)
    
    if "token" not in api_resp:
        print(f"{Fore.RED}Error: Authentication failed{Style.RESET_ALL}")
        print(f"Status code: {response.status_code}")
        print(f"Response keys: {list(api_resp.keys())}")
        print(f"Response: {json.dumps(api_resp, indent=2)}")
        sys.exit(1)
    
    HEADERS["Authorization"] = "Bearer " + api_resp["token"]
    print(f"{Fore.GREEN}Authentication successful{Style.RESET_ALL}")

def get_contest_setting(contestJid):
    if HEADERS.get("Authorization", None) == None:
        get_auth_token("ArvinCiu", CONFIG[JUDGELS_SUPERADMIN_KEY])
    URL = URIEL_BASE + URIEL_URL['setting'].format(contestJid = contestJid)
    api_resp = requests.get(URL, headers = HEADERS).json()
    return api_resp

def get_submission(contestJid, page):
    if HEADERS.get("Authorization", None) == None:
        get_auth_token("ArvinCiu", CONFIG[JUDGELS_SUPERADMIN_KEY])
    URL = URIEL_BASE + URIEL_URL['subm'].format(contestJid = contestJid, page = page)
    api_resp = requests.get(URL, headers = HEADERS).json()
    return api_resp["data"]["page"]

def get_problem_list(contestJid):
    if HEADERS.get("Authorization", None) == None:
        get_auth_token("ArvinCiu", CONFIG[JUDGELS_SUPERADMIN_KEY])
    
    # Get problem aliases
    URL = URIEL_BASE + URIEL_URL['subm'].format(contestJid = contestJid, page = 1)
    api_resp = requests.get(URL, headers = HEADERS).json()
    ret = dict()
    
    print(f"\n=== Problem Aliases ===")
    for k in api_resp["problemAliasesMap"]:
        alias = api_resp["problemAliasesMap"][k]
        print(f"Problem JID: {k} -> Alias: '{alias}' (length: {len(alias)})")
        
        # Extract the problem index from alias
        # Handle formats like "A1", "A2", "B1", "B2" where there are multiple versions per letter
        # Also handle "A", "Problem A", "A - Title", etc.
        
        # Try to extract letter and number: A1, B2, etc.
        import re
        match = re.match(r'^([A-Za-z])(\d+)', alias)
        if match:
            # Found pattern like "A1", "B2"
            letter = match.group(1).upper()
            version = int(match.group(2))
            # Calculate index: A1=1, A2=2, B1=3, B2=4, C1=5, C2=6, etc.
            letter_num = ord(letter) - ord('A')  # A=0, B=1, C=2, ...
            index = letter_num * 2 + version  # A1=1, A2=2, B1=3, B2=4, ...
            print(f"  Parsed as: Letter={letter}, Version={version}, Index={index}")
        elif len(alias) == 1 and alias.isalpha():
            # Simple case: single letter like "A"
            index = ord(alias.upper()) - ord('A') + 1
        elif alias and alias[0].isalpha():
            # First character is a letter: "A - Title" or "A Title"
            index = ord(alias[0].upper()) - ord('A') + 1
        elif alias and alias[-1].isalpha():
            # Last character is a letter: "Problem A"
            index = ord(alias[-1].upper()) - ord('A') + 1
        else:
            # Fallback: try to find the first letter in the string
            letter = None
            for char in alias:
                if char.isalpha():
                    letter = char
                    break
            if letter:
                index = ord(letter.upper()) - ord('A') + 1
            else:
                # No letter found, use sequential numbering
                index = len(ret) + 1
                print(f"{Fore.YELLOW}Warning: Could not extract letter from alias '{alias}', using index {index}{Style.RESET_ALL}")
        
        ret[k] = {
            "index": index,
            "alias": alias,
            "points": 100  # default points
        }
        print(f"  -> Assigned index: {index}")
    
    # Try to get problem points from problems endpoint
    try:
        problems_url = URIEL_BASE + URIEL_URL['problems'].format(contestJid = contestJid)
        print(f"Fetching problem metadata from: {problems_url}")
        problems_resp = requests.get(problems_url, headers = HEADERS).json()
        
        print(f"\n=== API Response Structure ===")
        print(f"Response keys: {list(problems_resp.keys())}")
        
        if "data" in problems_resp:
            print(f"Number of problems in response: {len(problems_resp['data'])}")
            if len(problems_resp['data']) > 0:
                print(f"\nFirst problem structure:")
                print(json.dumps(problems_resp['data'][0], indent=2))
            
            for prob in problems_resp['data']:
                prob_jid = prob.get("problemJid")
                if prob_jid and prob_jid in ret:
                    # Dynamically check for any point-related fields
                    points_value = None
                    possible_point_fields = ["points", "score", "weight", "value", "maxPoints", "totalPoints"]
                    
                    for field in possible_point_fields:
                        if field in prob and prob[field] is not None:
                            points_value = prob[field]
                            print(f"Found '{field}' = {points_value} for problem {prob.get('alias', prob_jid)}")
                            break
                    
                    if points_value is not None and points_value > 0:
                        ret[prob_jid]["points"] = points_value
                        print(f"  -> Using {points_value} points for problem {prob.get('alias', prob_jid)}")
                    else:
                        print(f"  -> No valid points found for problem {prob.get('alias', prob_jid)}, using default: 100")
        else:
            print(f"No 'data' field in response. Full response:")
            print(json.dumps(problems_resp, indent=2))
            
    except Exception as e:
        print(f"\n{Fore.YELLOW}Warning: Could not fetch problem points: {e}{Style.RESET_ALL}")
        print("Using default points (100) for all problems")
    
    print(f"\n=== Final Problem List ===")
    for prob_jid, prob_data in ret.items():
        print(f"Problem {prob_data['index']}: {prob_data['points']} points")
    
    return ret

def get_participants_list(contestJid):
    if HEADERS.get("Authorization", None) == None:
        get_auth_token("ArvinCiu", CONFIG[JUDGELS_SUPERADMIN_KEY])
    URL = URIEL_BASE + URIEL_URL['subm'].format(contestJid = contestJid, page = 1)
    api_resp = requests.get(URL, headers = HEADERS).json()
    return api_resp["config"]["userJids"]

def get_contestants_details(contestJid):
    """Fetch detailed contestant information from Judgels API"""
    if HEADERS.get("Authorization", None) == None:
        get_auth_token("ArvinCiu", CONFIG[JUDGELS_SUPERADMIN_KEY])
    
    try:
        # Try the contestants endpoint
        URL = URIEL_BASE + URIEL_URL['contestants'].format(contestJid=contestJid)
        print(f"\nFetching contestant details from: {URL}")
        api_resp = requests.get(URL, headers=HEADERS).json()
        
        print(f"Contestants API response keys: {list(api_resp.keys())}")
        
        if "data" in api_resp:
            contestants_data = {}
            data_obj = api_resp['data']
            
            # Check if data has pagination structure (like submissions endpoint)
            if isinstance(data_obj, dict) and "page" in data_obj:
                print(f"Data has pagination structure")
                print(f"Total count: {data_obj.get('totalCount')}")
                print(f"Page size: {data_obj.get('pageSize')}")
                contestants_list = data_obj.get("page", [])
                print(f"Number of contestants in this page: {len(contestants_list)}")
            elif isinstance(data_obj, list):
                print(f"Data is a direct list with {len(data_obj)} items")
                contestants_list = data_obj
            else:
                print(f"Unexpected data structure: {type(data_obj)}")
                print(f"Data keys: {list(data_obj.keys()) if isinstance(data_obj, dict) else 'N/A'}")
                return None
            
            if len(contestants_list) > 0:
                print(f"\nFirst contestant structure:")
                print(json.dumps(contestants_list[0], indent=2))
            else:
                print("No contestants found in the page")
            
            # Check for various maps that might contain user info
            profiles_map = api_resp.get("profilesMap", {})
            contestants_map = api_resp.get("contestantsMap", {})
            
            # Print what's actually in profilesMap
            if profiles_map:
                print(f"\n=== ProfilesMap Structure ===")
                print(f"Number of profiles: {len(profiles_map)}")
                first_profile_key = list(profiles_map.keys())[0]
                print(f"\nFirst profile (key: {first_profile_key}):")
                print(json.dumps(profiles_map[first_profile_key], indent=2))
            
            # Print what's in contestantsMap if it exists
            if contestants_map:
                print(f"\n=== ContestantsMap Structure ===")
                print(f"Number of contestants: {len(contestants_map)}")
                first_contestant_key = list(contestants_map.keys())[0]
                print(f"\nFirst contestant (key: {first_contestant_key}):")
                print(json.dumps(contestants_map[first_contestant_key], indent=2))
            
            for contestant in contestants_list:
                user_jid = contestant.get("userJid") if isinstance(contestant, dict) else None
                if user_jid:
                    profile = profiles_map.get(user_jid, {})
                    contestant_info = contestants_map.get(user_jid, {})
                    
                    # Print all available fields for debugging
                    print(f"\nProcessing user: {user_jid}")
                    print(f"  Contestant fields: {list(contestant.keys())}")
                    print(f"  Profile fields: {list(profile.keys())}")
                    print(f"  ContestantInfo fields: {list(contestant_info.keys())}")
                    
                    # Extract team name - check all possible fields
                    team_name = (
                        contestant.get("contestantName") or 
                        contestant_info.get("teamName") or
                        profile.get("name") or 
                        profile.get("username") or 
                        user_jid
                    )
                    
                    # Extract institution
                    institution = (
                        contestant.get("institutionName") or
                        contestant_info.get("institutionName") or
                        profile.get("country") or
                        "N/A"
                    )
                    
                    # Extract members if available
                    members = (
                        contestant_info.get("members", []) or
                        profile.get("members", []) or
                        contestant.get("members", [])
                    )
                    
                    contestants_data[user_jid] = {
                        "name": team_name,
                        "institutionName": institution,
                        "members": members if isinstance(members, list) else [],
                        "username": profile.get("username", team_name)
                    }
                    
                    print(f"  -> Extracted: name='{team_name}', institution='{institution}', members={len(members) if isinstance(members, list) else 0}")
                    
                    # Only process first 3 for debugging
                    if len(contestants_data) >= 3:
                        print(f"\n... (will process all {len(contestants_list)} contestants)")
                        # Continue to process all
                        pass
            
            # Save to contestants.json
            output_file = "contestants.json"
            with open(output_file, "w") as f:
                json.dump(contestants_data, f, indent=2)
            print(f"\n{Fore.GREEN}Saved {len(contestants_data)} contestants to {output_file}{Style.RESET_ALL}")
            if not any(c.get("members") for c in contestants_data.values()):
                print(f"{Fore.YELLOW}Note: 'members' field is empty - you may need to add team member names manually{Style.RESET_ALL}")
            
            return contestants_data
            
    except Exception as e:
        print(f"{Fore.YELLOW}Warning: Could not fetch contestant details: {e}{Style.RESET_ALL}")
        import traceback
        traceback.print_exc()
        print("\nThe contestants.json file with team members is typically created manually.")
        print("You can create it with this format:")
        print(json.dumps({
            "JIDUSERexample": {
                "name": "Team Name",
                "institutionName": "University Name",
                "members": ["Member 1", "Member 2", "Member 3"],
                "username": "team_username"
            }
        }, indent=2))
    
    return None

def parsing_submission(submissions, prob_index, setting, participants):
    ret = dict()
    contest_start = setting["beginTime"]
    for submisi in submissions:
        verdict = "WA"
        if submisi["latestGrading"]["verdict"]["code"] == "AC": verdict = "AC"

        ret[submisi["id"]] = {
            "user_id": submisi["userJid"],
            "problem_index": prob_index[submisi["problemJid"]]["index"],
            "verdict": verdict,
            "submitted_seconds": (submisi["time"] - contest_start) // 1000
        }

    return ret

common_surname = ["Muhammad", "Muhamad", "Mohammad", "Mohamad"]

def genstring(lst):
    ans = ""
    for st in lst:
        if(ans != ""):
            ans += ", "
        total_nama = st.split()[0]
        if(total_nama in common_surname):
            total_nama = total_nama[0] + "."
        for idx, nama in enumerate(st.split()):
            if(idx == 0): continue
            total_nama += " "
            if(nama not in common_surname and len(total_nama) + len(nama) < 15):
                total_nama += nama
            else: total_nama += nama[0] + "."
        ans += total_nama
    return ans

def parsing_users(participants, filename):
    ret = dict()
    users = {}
    
    # Try to load user data from file if it exists
    if os.path.exists(filename):
        print(f"Loading user data from {filename}")
        with open(filename) as json_file:
            users = json.load(json_file)
    else:
        print(f"{Fore.YELLOW}Warning: {filename} not found. Will use JIDs as names.{Style.RESET_ALL}")
    
    for jid in participants:
        if users.get(jid, None) == None:
            users[jid] = {
                "name": jid,  # Use JID as fallback name
                "institutionName": "N/A"
            }
        try:
            # Check if 'members' field exists, otherwise just use name
            members_str = ""
            if "members" in users[jid]:
                members_str = genstring(users[jid]["members"])
            
            ret[jid] = {
                "name": users[jid].get("name", jid),
                "college": users[jid].get("institutionName", "N/A").title(),
                "is_exclude": False,
                "members": members_str,
            }
        except Exception as e:
            print(f"{Fore.RED}Failed to parse user {jid}: {e}{Style.RESET_ALL}")
            if "name" in users[jid]:
                print(users[jid]["name"])
    return ret

if __name__ == "__main__":
    if len(sys.argv) < 2:
        print("Usage: {} contestJID".format(sys.argv[0]))
        exit(-1)
        
    CONTEST_JID = sys.argv[1]
    CONTEST_SETTING = get_contest_setting(CONTEST_JID)
    PROB_LIST = get_problem_list(CONTEST_JID)
    
    # Try to fetch contestant details from API
    print(f"\n{'='*50}")
    print("Attempting to fetch contestant details...")
    print(f"{'='*50}")
    contestants_data = get_contestants_details(CONTEST_JID)
    
    PARTICIPANT_LIST = get_participants_list(CONTEST_JID)
    
    # If contestants.json doesn't exist and API fetch failed, generate a template
    if not os.path.exists("contestants.json"):
        print(f"\n{Fore.YELLOW}Generating contestants.json template...{Style.RESET_ALL}")
        template = {}
        for jid in PARTICIPANT_LIST:
            template[jid] = {
                "name": "Team Name Here",
                "institutionName": "University Name Here",
                "members": ["Member 1", "Member 2", "Member 3"],
                "username": jid
            }
        with open("contestants.json", "w") as f:
            json.dump(template, f, indent=2)
        print(f"{Fore.GREEN}Created contestants.json template with {len(PARTICIPANT_LIST)} participants{Style.RESET_ALL}")
        print(f"{Fore.YELLOW}Please edit contestants.json to add actual team names and member names{Style.RESET_ALL}")

    all_submission = list()
    print("== Fetch Submission Report ==")
    for i in range(1, 9999999):
        print(f"Page {i}", flush=True)
        res = get_submission(CONTEST_JID, i)
        if len(res) == 0:
            break
        else:
            all_submission += res

    # Extract problem weights and aliases from PROB_LIST
    problem_weights = {}
    problem_aliases = {}
    for prob_jid, prob_data in PROB_LIST.items():
        problem_weights[prob_data["index"]] = prob_data["points"]
        problem_aliases[prob_data["index"]] = prob_data["alias"]
    
    contest_json = {
        "problem_count": len(PROB_LIST),
        "problem_weights": problem_weights,
        "problem_aliases": problem_aliases,
        "solutions": parsing_submission(all_submission[::-1], PROB_LIST, CONTEST_SETTING, PARTICIPANT_LIST),
        "users": parsing_users(PARTICIPANT_LIST, "contestants.json")
    }

    with open("contest-data.json", "w+") as contest_file:
        json.dump(contest_json, contest_file, indent=2)
    
    print(f"\n{Fore.GREEN}{'='*50}{Style.RESET_ALL}")
    print(f"{Fore.GREEN}Success! Generated contest-data.json{Style.RESET_ALL}")
    print(f"{Fore.GREEN}{'='*50}{Style.RESET_ALL}")
    print(f"Problems: {len(PROB_LIST)}")
    print(f"Participants: {len(PARTICIPANT_LIST)}")
    print(f"Submissions: {len(all_submission)}")
    print(f"\nProblem weights:")
    for idx in sorted(problem_weights.keys()):
        print(f"  Problem {idx}: {problem_weights[idx]} points")
