function Resolver(solutions, users, problem_count, problem_weights, problem_aliases){
	this.solutions = solutions;
	this.users = users;
	this.problem_count = problem_count;
	this.problem_weights = problem_weights || {};
	this.problem_aliases = problem_aliases || {};
	// If no weights provided, default all problems to 1 point (ICPC style)
	if (Object.keys(this.problem_weights).length === 0) {
		for (var i = 1; i <= problem_count; i++) {
			this.problem_weights[i] = 1;
		}
	}
	// If no aliases provided, default to A, B, C, etc.
	if (Object.keys(this.problem_aliases).length === 0) {
		for (var i = 1; i <= problem_count; i++) {
			this.problem_aliases[i] = String.fromCharCode(64 + i);
		}
	}
	// Contest duration: 200 minutes, freeze at last 60 minutes
	// Frozen at: 200 - 60 = 140 minutes = 8400 seconds
	this.frozen_seconds = 140 * 60;
	this.operations = [];
}

Resolver.prototype.status = function(problem) {
	if(!problem) {
		return "untouched";
	}
	if(problem.old_verdict == 'NA' && problem.new_verdict == 'NA')
		return "untouched";
	else if(problem.old_verdict == 'AC')
		return "ac";
	else if(problem.new_verdict == 'NA')
		return "failed";
	else 
		return "frozen";
}

Resolver.prototype.isFirstSolve = function(user_id, problem_index, revealed_problems) {
	// Check if user and problem exist
	if (!this.rank[user_id] || !this.rank[user_id].problem[problem_index]) {
		return false;
	}
	
	var user_ac_time = this.rank[user_id].problem[problem_index].ac_penalty;
	if (!user_ac_time || user_ac_time === 0) {
		return false;
	}
	
	var user_problem = this.rank[user_id].problem[problem_index];
	var is_fully_revealed = revealed_problems[problem_index];
	
	// If user got AC before freeze, check if they're first among pre-freeze solvers
	// This guarantees first solve even if frozen submissions haven't been revealed yet
	if (user_problem.old_verdict === 'AC' && user_ac_time <= this.frozen_seconds) {
		var min_prefrozen_ac = user_ac_time;
		for (var uid in this.rank) {
			if (!this.rank[uid].problem[problem_index]) {
				continue;
			}
			var other_problem = this.rank[uid].problem[problem_index];
			// Only check pre-freeze ACs (old_verdict)
			if (other_problem.old_verdict === 'AC' && other_problem.ac_penalty > 0) {
				if (other_problem.ac_penalty < min_prefrozen_ac) {
					return false; // Someone else solved it earlier before freeze
				}
			}
		}
		// User is first among pre-freeze solvers, so definitely first overall
		console.log('Pre-freeze first solve: Problem', problem_index, 'User', user_id, 'Time:', user_ac_time);
		return true;
	}
	
	// If problem is fully revealed, check global first solver
	if (is_fully_revealed) {
		var min_ac_time = user_ac_time;
		for (var uid in this.rank) {
			if (!this.rank[uid].problem[problem_index]) {
				continue;
			}
			var other_ac_time = this.rank[uid].problem[problem_index].ac_penalty;
			if (other_ac_time > 0 && other_ac_time < min_ac_time) {
				return false;
			}
		}
		console.log('Post-reveal first solve: Problem', problem_index, 'User', user_id, 'Time:', user_ac_time);
		return true;
	}
	
	return false;
}

Resolver.prototype.calcOperations = function() {
	this.rank = {};
	for(var solution_id in this.solutions) {
		var sol = this.solutions[solution_id];
		if(['WT', 'CE', 'VE', 'SE'].indexOf(sol.verdict) != -1) {
			continue;
		}
		if(Object.keys(this.rank).indexOf(sol.user_id) == -1) {
			this.rank[sol.user_id] = {'score':0, 'penalty':0, 'penalty_minutes':0, 'user_id':sol.user_id, 'baloon':''};
			this.rank[sol.user_id].problem = {};
			for(var i = 1; i <= this.problem_count; i++) {
				this.rank[sol.user_id].problem[i] = {
					'old_penalty':0,
					'new_penalty':0,
					'old_verdict':'NA',
					'new_verdict':'NA',
					'old_submissions':0,	//include the AC submission
					'frozen_submissions': 0,
					'new_submissions':0,
					'ac_penalty':0
				};
			}
		}
		
		if(this.rank[sol.user_id].problem[sol.problem_index].old_verdict=='AC') {
			continue;
		}
		if(sol.submitted_seconds <= this.frozen_seconds) {
			this.rank[sol.user_id].problem[sol.problem_index].old_verdict = sol.verdict;
			if(sol.verdict == 'AC') {
				this.rank[sol.user_id].problem[sol.problem_index].old_submissions++;
				this.rank[sol.user_id].problem[sol.problem_index].ac_penalty = sol.submitted_seconds;
				this.rank[sol.user_id].problem[sol.problem_index].old_penalty = this.rank[sol.user_id].problem[sol.problem_index].ac_penalty + 10 * 60 * (this.rank[sol.user_id].problem[sol.problem_index].old_submissions - 1);
				var problem_points = this.problem_weights[sol.problem_index] || 1;
				this.rank[sol.user_id].score += problem_points;
				this.rank[sol.user_id].baloon += '🎈';
				// Track latest AC time and add failed submission penalties
				if (sol.submitted_seconds > this.rank[sol.user_id].penalty) {
					this.rank[sol.user_id].penalty = sol.submitted_seconds;
				}
				// Add penalty minutes for failed submissions (10 minutes each)
				var failed_attempts = this.rank[sol.user_id].problem[sol.problem_index].old_submissions - 1;
				this.rank[sol.user_id].penalty_minutes += failed_attempts * 10 * 60;
			}
			else {
				this.rank[sol.user_id].problem[sol.problem_index].old_submissions++;
			}
		}
		else {	//after standings get frozen	
			if(this.rank[sol.user_id].problem[sol.problem_index].new_verdict=='AC') {
				this.rank[sol.user_id].problem[sol.problem_index].frozen_submissions++;
				continue;
			}
			this.rank[sol.user_id].problem[sol.problem_index].new_verdict = sol.verdict;
			if(sol.verdict == 'AC') {
				this.rank[sol.user_id].problem[sol.problem_index].frozen_submissions++;
				this.rank[sol.user_id].problem[sol.problem_index].new_submissions = this.rank[sol.user_id].problem[sol.problem_index].old_submissions + this.rank[sol.user_id].problem[sol.problem_index].frozen_submissions;
				this.rank[sol.user_id].problem[sol.problem_index].ac_penalty = sol.submitted_seconds;
				this.rank[sol.user_id].problem[sol.problem_index].new_penalty = this.rank[sol.user_id].problem[sol.problem_index].ac_penalty + 10 * 60 * (this.rank[sol.user_id].problem[sol.problem_index].new_submissions - 1);
			}
			else {
				this.rank[sol.user_id].problem[sol.problem_index].frozen_submissions++;
			}
		}
	}
	var uids = Object.keys(this.rank);
	this.rank2 = [];
	for(var key in uids) {
		var user_id = uids[key];
		this.rank2.push(this.rank[user_id]);
	}
	this.rank2.sort(function(a, b){
		if(a.score == b.score) {
			// Compare total penalty (latest AC time + penalty minutes)
			var penalty_a = a.penalty + a.penalty_minutes;
			var penalty_b = b.penalty + b.penalty_minutes;
			return penalty_a - penalty_b;
		}
		return b.score - a.score;
	});
	var rnk = 0;
	for (var i = 0; i < this.rank2.length; ++i) {
		var user_id = this.rank2[i].user_id;
		if (this.users[user_id].is_exclude === true) {
			this.rank2[i].rank_show = "*";
			this.rank[user_id].rank_show = "*";
		} else {
			rnk++;
			this.rank2[i].rank_show = rnk;
			this.rank[user_id].rank_show = rnk;
		}
	}
	//this.rank2.length = 200;
	this.rank_frozen = $.extend(true, [], this.rank2);
	for(var i = this.rank2.length - 1; i >= 0; i--) {
		var flag = true;
		while(flag) {
			flag = false;
			for(var j = 1; j <= this.problem_count; j++) {
				// Skip if this problem doesn't exist for this user
				if(!this.rank2[i].problem[j]) {
					continue;
				}
				if(this.status(this.rank2[i].problem[j]) == "frozen") {
					flag = true;
					var op = {
						id: this.operations.length, 
						user_id: this.rank2[i].user_id,
						problem_index: j,
      					old_verdict: this.rank2[i].problem[j].old_verdict,
						new_verdict: this.rank2[i].problem[j].new_verdict,
						old_submissions: this.rank2[i].problem[j].old_submissions,
						frozen_submissions: this.rank2[i].problem[j].frozen_submissions,
						new_submissions: this.rank2[i].problem[j].new_submissions,
						old_rank: i,
						new_rank: -1,
						old_rank_show: this.rank2[i].rank_show,
						new_rank_show: -1,
						old_penalty: this.rank2[i].problem[j].old_penalty,
						new_penalty: this.rank2[i].problem[j].new_penalty
					};
					var tmp = this.rank2[i];
					if(tmp.problem[j].new_verdict == 'AC') {
						var problem_points = this.problem_weights[j] || 1;
						tmp.score += problem_points;
						tmp.baloon += '🎈';
						// Update penalty to latest AC time
						var ac_time = tmp.problem[j].ac_penalty || 0;
						if (ac_time > tmp.penalty) {
							tmp.penalty = ac_time;
						}
						// Add penalty minutes for failed submissions
						var failed_attempts = tmp.problem[j].new_submissions - 1;
						if (!tmp.penalty_minutes) tmp.penalty_minutes = 0;
						tmp.penalty_minutes += failed_attempts * 10 * 60;
					}
					tmp.problem[j].old_verdict = tmp.problem[j].new_verdict;
					tmp.problem[j].new_verdict = "NA";
					var k = i -1;
					// Compare using total penalty (latest AC time + penalty minutes)
					var tmp_total_penalty = tmp.penalty + (tmp.penalty_minutes || 0);
					while(k >= 0) {
						var k_total_penalty = this.rank2[k].penalty + (this.rank2[k].penalty_minutes || 0);
						if (this.rank2[k].score < tmp.score || (this.rank2[k].score == tmp.score && k_total_penalty > tmp_total_penalty)) {
							if (tmp.rank_show !== "*" && this.rank2[k].rank_show !== "*") {
								tmp.rank_show--;
								this.rank2[k].rank_show++;
							}
							this.rank2[k+1] = this.rank2[k];
							k--;
						} else {
							break;
						}
					}
					this.rank2[k+1] = tmp;
					op.new_rank = k+1;
					op.new_rank_show = tmp.rank_show;
					this.operations.push(op);
					break;
				}
			}
		}
	}
}