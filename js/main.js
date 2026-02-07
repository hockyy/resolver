/**
 *  main.js
 */

// Vuejs
function vuejs() {
      
    var RANKS_KEY = 'icpc-ranks';
    var OPER_FLAG_KEY = 'operation-flag';

    var FLAHING_TIME = 100; //闪烁时间
    var ROLLING_TIME = 1000; //排名上升时间
    window.Storage = {
        fetch: function(type) {
            if(type == 'ranks')
                return JSON.parse(localStorage.getItem(RANKS_KEY)) || window.resolver.rank_frozen;
            else if(type == 'opera_flag')
                return localStorage.getItem(OPER_FLAG_KEY) || 0;
        },

        update: function(type, data) {
            if(type == 'ranks')
                localStorage.setItem(RANKS_KEY, JSON.stringify(data));
            else if(type == 'opera_flag')
                localStorage.setItem(OPER_FLAG_KEY, data);
        }
    };

    window.Operation = {
        next: function() {
            vm.$data.op_status = false;
            var op = vm.$data.operations[vm.$data.op_flag];
            var op_length = vm.$data.operations.length - 1;
            if(vm.$data.op_flag < op_length)
                var op_next = vm.$data.operations[vm.$data.op_flag+1];
            console.log(op);
            var ranks = vm.$data.ranks;
            var rank_old = ranks[op.old_rank];
            
            // Safety check: skip if problem doesn't exist
            if (!rank_old.problem[op.problem_index]) {
                vm.$data.op_flag++;
                vm.$data.op_status = true;
                return;
            }
            
            // Check if this problem has any more frozen submissions after this reveal
            var has_more_frozen = false;
            for (var i = 0; i < ranks.length; i++) {
                var problem = ranks[i].problem[op.problem_index];
                if (problem && resolver.status(problem) === 'frozen') {
                    has_more_frozen = true;
                    break;
                }
            }
            // If no more frozen submissions for this problem, mark it as revealed
            if (!has_more_frozen) {
                vm.$data.revealed_problems[op.problem_index] = true;
                // Force Vue to update so first-solve highlighting appears
                vm.$data.revealed_problems = Object.assign({}, vm.$data.revealed_problems);
                // Force re-render of visible ranks
                Vue.nextTick(function() {
                    // Trigger Vue to re-evaluate class bindings
                    var ranksTemp = vm.$data.ranks.slice();
                    vm.$data.ranks = ranksTemp;
                });
            }

            var el_old = $('#rank-' + op.old_rank);
            var el_new = $('#rank-' + op.new_rank);

            el_old
                .find('.p-'+op.problem_index).addClass('uncover');
            if(op.new_rank == op.old_rank){
                if(vm.$data.op_flag < op_length)
                    var el_old_next = $('#rank-' + op_next.old_rank);
                setTimeout(function(){ 
                    if(op.new_verdict == 'AC'){
                        var problem_points = resolver.problem_weights[op.problem_index] || 1;
                        rank_old.score += problem_points;
                        // Update penalty to latest AC time if this is later
                        var ac_time = rank_old.problem[op.problem_index].ac_penalty || 0;
                        if (ac_time > rank_old.penalty) {
                            rank_old.penalty = ac_time;
                        }
                        rank_old.problem[op.problem_index].old_penalty = op.new_penalty;
                        
                        // ONLY add penalty minutes for problems revealed as AC (never for unsolved problems)
                        // old_verdict != 'AC' means penalty wasn't counted before freeze
                        if (op.old_verdict != 'AC') {
                            var failed_attempts = op.new_submissions - 1;
                            if (!rank_old.penalty_minutes) rank_old.penalty_minutes = 0;
                            rank_old.penalty_minutes += failed_attempts * 10 * 60;
                        }
                        
                        // Add floating score animation
                        var scorePopup = $('<div class="score-popup">+' + problem_points + '</div>');
                        el_old.css('position', 'relative').append(scorePopup);
                        setTimeout(function() {
                            scorePopup.remove();
                        }, 1500);
                    }
                    rank_old.problem[op.problem_index].old_verdict = op.new_verdict;
                    rank_old.problem[op.problem_index].new_verdict = "NA";
                    
                    //if(op.new_submissions > 0) {
                    if(op.new_verdict == 'AC'){
                        rank_old.problem[op.problem_index].old_submissions += op.frozen_submissions;
                        rank_old.problem[op.problem_index].frozen_submissions = 0;
                        rank_old.problem[op.problem_index].new_submissions = 0;
                    }
                    else {
                        rank_old.problem[op.problem_index].old_submissions +=  op.frozen_submissions;
                        rank_old.problem[op.problem_index].frozen_submissions = 0;
                        rank_old.problem[op.problem_index].new_submissions = 0;
                    }
                    Vue.nextTick(function(){
                        el_old
                            .find('.p-'+op.problem_index).addClass('uncover');
                    });
                        
                    setTimeout(function(){
                        vm.selected(el_old, 'remove');
                        if(vm.$data.op_flag < op_length)
                            vm.selected(el_old_next, 'add');
                        el_old.find('.p-'+op.problem_index).removeClass('uncover');
                        // vm.scrollToTop(op.old_rank, op_next.old_rank);
                        vm.$data.op_flag += 1;
                        vm.$data.op_status = true;
                        
                        // Scroll to top when all operations are complete
                        if(vm.$data.op_flag >= op_length) {
                            setTimeout(function() {
                                $('html, body').animate({
                                    scrollTop: 0
                                }, 2000);
                            }, 1000);
                        }
                    }, FLAHING_TIME + 100);
                }, FLAHING_TIME);
            }else{
                var old_pos_top = el_old.position().top;
                var new_pos_top = el_new.position().top;
                var distance = new_pos_top - old_pos_top;
                var win_heigth = $(window).height();
                if(Math.abs(distance) > win_heigth){
                    distance = -(win_heigth + 100);
                }
                var j = op.old_rank - 1;
                var el_obj = [];
                for(j; j >= op.new_rank; j--){
                    var el = $('#rank-'+ j);
                    el.rank_obj = ranks[j];
                    el_obj.push(el);
                }
                setTimeout(function(){
                    // return function(){
                        // 修改原始数据
                        if(op.new_verdict == 'AC'){
                            var problem_points = resolver.problem_weights[op.problem_index] || 1;
                            rank_old.score += problem_points;
                            rank_old.rank_show = op.new_rank_show;
                            console.log("new_rank_show" + op.new_rank_show);
                            // Update penalty to latest AC time if this is later
                            var ac_time = rank_old.problem[op.problem_index].ac_penalty || 0;
                            if (ac_time > rank_old.penalty) {
                                rank_old.penalty = ac_time;
                            }
                            rank_old.problem[op.problem_index].old_penalty = op.new_penalty;
                            
                            // ONLY add penalty minutes for failed submissions if this problem gets AC
                            // If problem was never AC before freeze (old_verdict != 'AC'), add all failed attempts
                            if (op.old_verdict != 'AC') {
                                var failed_attempts = op.new_submissions - 1;
                                if (!rank_old.penalty_minutes) rank_old.penalty_minutes = 0;
                                rank_old.penalty_minutes += failed_attempts * 10 * 60;
                            }
                            
                            // Add floating score animation
                            var scorePopup = $('<div class="score-popup">+' + problem_points + '</div>');
                            el_old.css('position', 'relative').append(scorePopup);
                            setTimeout(function() {
                                scorePopup.remove();
                            }, 1500);
                        }
                        rank_old.problem[op.problem_index].old_verdict = op.new_verdict;
                        rank_old.problem[op.problem_index].new_verdict = "NA";
                        
                        //if(op.new_submissions > 0) {
                        if(op.new_verdict == 'AC'){
                            rank_old.problem[op.problem_index].old_submissions += op.frozen_submissions;
                            rank_old.problem[op.problem_index].frozen_submissions = 0;
                            rank_old.problem[op.problem_index].new_submissions = 0;
                        }
                        else {
                            rank_old.problem[op.problem_index].old_submissions +=  op.frozen_submissions;
                            rank_old.problem[op.problem_index].frozen_submissions = 0;
                            rank_old.problem[op.problem_index].new_submissions = 0;
                        }
                        //
                        Vue.nextTick(function(){
                            //添加揭晓题目闪动效果
                            el_old
                                .find('.p-'+op.problem_index).addClass('uncover');
                            //修改排名
                            el_old.find('.rank').text(op.new_rank_show);
                            el_obj.forEach(function(val,i){ 
                                var dom_rank = el_obj[i].find('.rank');
                                var dom_rank_old = el_old.find('.rank');
                                if (dom_rank.text() !== "*" && dom_rank_old.text() !== "*") {
                                    var new_rank_show = Number(dom_rank.text())+1;
                                    dom_rank.text(new_rank_show);
                                    el_obj[i].rank_obj.rank_show = new_rank_show; 
                                }
                            });
                        });

                    setTimeout(function(){ 
                        el_old
                            .css('position', 'relative')
                            .animate({ top: distance+'px' }, ROLLING_TIME, function(){
                                el_new.removeAttr('style');
                                el_old.removeAttr('style');
                                var ranks_tmp = $.extend(true, [], ranks);
                                var data_old = ranks_tmp[op.old_rank];
                                var i = op.old_rank - 1;
                                for(i; i >= op.new_rank; i--){
                                    ranks_tmp[i+1] = ranks_tmp[i];
                                }
                                ranks_tmp[op.new_rank] = data_old;
                                vm.$set('ranks', ranks_tmp);
                                Vue.nextTick(function () {
                                    el_obj.forEach(function(val,i){ el_obj[i].removeAttr('style'); });
                                    el_old.find('.p-'+op.problem_index).removeClass('uncover');
                                    if(vm.$data.op_flag < op_length)
                                        var el_old_next = $('#rank-' + op_next.old_rank);
                                    vm.selected(el_old, 'remove');
                                    if(vm.$data.op_flag < op_length)
                                        vm.selected(el_old_next, 'add');
                                    // vm.scrollToTop(op.old_rank, op.new_rank);
                                    vm.$data.op_flag += 1;
                                    vm.$data.op_status = true;
                                    
                                    // Scroll to top when all operations are complete
                                    if(vm.$data.op_flag >= op_length) {
                                        setTimeout(function() {
                                            $('html, body').animate({
                                                scrollTop: 0
                                            }, 2000);
                                        }, 1000);
                                    }
                                });
                            });
                        for(var i = 0 ; i<el_obj.length ; ++i) {
                            if(106*(i-1)<=win_heigth){
                                el_obj[i].animate({'top': 106+'px'},ROLLING_TIME);
                            }
                            else {
                                el_obj[i].css({'top': 106+'px'});
                            }
                        }
                    }, FLAHING_TIME + 100);// two loop    
                    // };
                }, FLAHING_TIME);
            }
        },

        back: function() {

        }
    };
    
    Vue.filter('toMinutes', function (value) {
        var totalSeconds = parseInt(value);
        var hours = Math.floor(totalSeconds / 3600);
        var minutes = Math.floor((totalSeconds % 3600) / 60);
        var seconds = totalSeconds % 60;
        return String(hours).padStart(2, '0') + ':' + 
               String(minutes).padStart(2, '0') + ':' + 
               String(seconds).padStart(2, '0');
    });

    Vue.filter('problemStatus', function (problem) {
        return resolver.status(problem);
    });
    
    Vue.filter('submissions', function (problem) {
        if (!problem) {
            return '';
        }
        var st = resolver.status(problem);
        if(st == 'ac') {
            var failedAttempts = problem.old_submissions - 1;
            var totalSeconds = parseInt(problem.old_penalty);
            var hours = Math.floor(totalSeconds / 3600);
            var minutes = Math.floor((totalSeconds % 3600) / 60);
            var seconds = totalSeconds % 60;
            var timeStr = String(hours).padStart(2, '0') + ':' + 
                         String(minutes).padStart(2, '0') + ':' + 
                         String(seconds).padStart(2, '0');
            return '+' + failedAttempts + '<br><span class="submission-time">' + timeStr + '</span>';
        }
        else if(st == 'frozen')
            return problem.old_submissions + '+' + problem.frozen_submissions;
        else if(st == 'failed')
            return problem.old_submissions;
        else 
            return '';
        // todo
    });

    Vue.config.debug = true;

    window.vm = new Vue({
        el: '.app',

        data: {
            op_flag: Number(Storage.fetch('opera_flag')),
            op_status: true,  // running: false, stop: true
            p_count: resolver.problem_count,
            ranks: Storage.fetch('ranks'),
            //ranks: resolver.rank_frozen,
            operations: resolver.operations,
            users: resolver.users,
            resolver: resolver,
            revealed_problems: {} // Track which problems have been fully revealed
        },

        ready: function () {
            this.$watch('ranks', function(ranks){
                Storage.update('ranks', ranks);
            }, {'deep': true});

            this.$watch('op_flag', function(op_flag){
                Storage.update('opera_flag', op_flag);
            }, {'deep': true});

            if(this.op_flag < this.operations.length){
                var op = this.operations[this.op_flag];
                this.selected($('#rank-'+op.old_rank), 'add');
            }
            
            // Initialize revealed_problems - check which problems have no frozen submissions
            var revealedProblems = {};
            for (var i = 1; i <= this.p_count; i++) {
                var has_frozen = false;
                for (var j = 0; j < this.ranks.length; j++) {
                    var problem = this.ranks[j].problem[i];
                    if (problem && resolver.status(problem) === 'frozen') {
                        has_frozen = true;
                        break;
                    }
                }
                revealedProblems[i] = !has_frozen;
            }
            this.revealed_problems = revealedProblems;
        },

        methods: {
            reset: function(){
                if(confirm('Do you want to reset?')){    
                    localStorage.clear();
                    window.location.reload();
                }
            },
            
            getProblemClass: function(team, problemIndex) {
                var problem = team.problem[problemIndex];
                if (!problem) {
                    return 'untouched';
                }
                var status = resolver.status(problem);
                
                // Check for first solve - isFirstSolve now handles both pre-freeze and revealed cases
                if (status === 'ac') {
                    var isFirst = resolver.isFirstSolve(team.user_id, problemIndex, this.revealed_problems);
                    // Debug logging
                    if (isFirst) {
                        console.log('First solve found: Problem', problemIndex, 'User', team.user_id, 'Time:', problem.ac_penalty);
                    }
                    if (isFirst) {
                        return 'first-solve';
                    }
                }
                return status;
            },
            
            skipToEnd: function() {
                // Process all remaining operations instantly
                while(this.op_flag < this.operations.length) {
                    var op = this.operations[this.op_flag];
                    var ranks = this.ranks;
                    var rank_old = ranks[op.old_rank];
                    
                    // Skip if problem doesn't exist (safety check)
                    if (!rank_old.problem[op.problem_index]) {
                        this.op_flag += 1;
                        continue;
                    }
                    
                    // Apply the changes
                    if(op.new_verdict == 'AC'){
                        var problem_points = resolver.problem_weights[op.problem_index] || 1;
                        rank_old.score += problem_points;
                        // Update penalty to latest AC time if this is later
                        var ac_time = rank_old.problem[op.problem_index].ac_penalty || 0;
                        if (ac_time > rank_old.penalty) {
                            rank_old.penalty = ac_time;
                        }
                        rank_old.problem[op.problem_index].old_penalty = op.new_penalty;
                        
                        // ONLY add penalty minutes for failed submissions if this problem gets AC
                        // If problem was never AC before freeze (old_verdict != 'AC'), add all failed attempts
                        if (op.old_verdict != 'AC') {
                            var failed_attempts = op.new_submissions - 1;
                            if (!rank_old.penalty_minutes) rank_old.penalty_minutes = 0;
                            rank_old.penalty_minutes += failed_attempts * 10 * 60;
                        }
                    }
                    rank_old.problem[op.problem_index].old_verdict = op.new_verdict;
                    rank_old.problem[op.problem_index].new_verdict = "NA";
                    
                    if(op.new_verdict == 'AC'){
                        rank_old.problem[op.problem_index].old_submissions += op.frozen_submissions;
                        rank_old.problem[op.problem_index].frozen_submissions = 0;
                        rank_old.problem[op.problem_index].new_submissions = 0;
                    }
                    else {
                        rank_old.problem[op.problem_index].old_submissions += op.frozen_submissions;
                        rank_old.problem[op.problem_index].frozen_submissions = 0;
                        rank_old.problem[op.problem_index].new_submissions = 0;
                    }
                    
                    // Update rank if needed
                    if(op.new_rank != op.old_rank) {
                        rank_old.rank_show = op.new_rank_show;
                        var ranks_tmp = $.extend(true, [], ranks);
                        var data_old = ranks_tmp[op.old_rank];
                        
                        // Update rank_show for displaced teams
                        for(var i = op.old_rank - 1; i >= op.new_rank; i--){
                            if (ranks_tmp[i].rank_show !== "*" && data_old.rank_show !== "*") {
                                ranks_tmp[i].rank_show++;
                            }
                            ranks_tmp[i+1] = ranks_tmp[i];
                        }
                        ranks_tmp[op.new_rank] = data_old;
                        this.ranks = ranks_tmp;
                    }
                    
                    this.op_flag += 1;
                }
                
                // Mark all problems as revealed
                for (var i = 1; i <= this.p_count; i++) {
                    this.revealed_problems[i] = true;
                }
                
                // Force Vue to update by creating new object reference
                this.revealed_problems = Object.assign({}, this.revealed_problems);
                
                // Force Vue to re-render ranks to update first-solve highlighting
                // Need to create deep copy to trigger Vue reactivity
                var self = this;
                this.$nextTick(function() {
                    // Force complete re-render by toggling a dummy property
                    self.ranks = self.ranks.map(function(rank) {
                        return Object.assign({}, rank);
                    });
                    
                    // Second nextTick to ensure DOM is updated
                    self.$nextTick(function() {
                        // Scroll to top
                        $('html, body').animate({
                            scrollTop: 0
                        }, 1000);
                    });
                });
            },

            selected: function(el, type){
                if(type == 'add'){
                    el.addClass('selected');
                    var win_height = $(window).height();
                    var header_height = 40 + 56; // navbar + rank-list-header (approx)
                    var available_height = win_height - header_height;
                    var el_height = el.outerHeight();
                    var el_pos = el.offset().top;
                    var current_scroll = $(window).scrollTop();
                    // Center the element in the available space below the header
                    var target_scroll = el_pos - header_height - (available_height / 2) + (el_height / 2);
                    
                    // Calculate scroll distance to determine animation speed
                    var scroll_distance = Math.abs(target_scroll - current_scroll);
                    // Slower scroll if skipping multiple contestants (more visible)
                    // Base: 1200ms, add 150ms per 100px scrolled (capped at 3000ms)
                    var scroll_duration = Math.min(1200 + (scroll_distance / 100) * 150, 3000);
                    
                    $('html, body').animate({
                        scrollTop: target_scroll
                    }, scroll_duration);
                    // window.scrollTo({
                    //     top: offset+600,
                    //     left: 0,
                    //     behavior: 'smooth'
                    // });
                }else if(type == 'remove')
                    el.removeClass('selected');
                
            },

            scrollToTop: function(old_rank, new_rank){
                var next_scrollY = -(new_rank * 75 + 52); // 75px: rank-item height; 52px: header
                scrollInterval = setInterval(function(){
                    if (window.scrollY != next_scrollY) {
                        window.scrollBy(0, -1);
                    }
                    else clearInterval(scrollInterval); 
                },30);

            }

        }
    });
}

$.getJSON("contest.json", function(data){
    // Check if there's saved state and ask user whether to restore or start fresh
    var hasSavedState = localStorage.getItem('operation-flag') && parseInt(localStorage.getItem('operation-flag')) > 0;
    
    if (hasSavedState) {
        var restore = confirm('Restore previous resolver state?\n\nClick OK to continue from where you left off.\nClick Cancel to start fresh from the beginning.');
        if (!restore) {
            localStorage.clear();
        }
    }
    
    var resolver = new Resolver(data.solutions, data.users, data.problem_count, data.problem_weights, data.problem_aliases);
    window.resolver = resolver;
    resolver.calcOperations();
    vuejs();

    // var el = $("#rank-0").position().top;
    // alert(el);
    // alert(window.scrollY);
    // alert($(document).height());
    // alert(document.body.clientHeight);

    document.onkeydown = function(event){
        var e = event || window.event || arguments.callee.caller.arguments[0];
        if(e && e.keyCode == 37 /*&& vm.$data.op_status*/){ // key left
            Operation.back();
        }
        if(e && e.keyCode == 39 && vm.$data.op_status){ // key right
            Operation.next();
        }
        if(e && e.keyCode == 32 && vm.$data.op_status){ // spacebar - skip to end
            e.preventDefault();
            vm.skipToEnd();
        }
    };
    
    // Detect fullscreen changes
    function onFullscreenChange() {
        if (document.fullscreenElement || document.webkitFullscreenElement || 
            document.mozFullScreenElement || document.msFullscreenElement ||
            window.innerHeight == screen.height) {
            document.body.classList.add('fullscreen');
        } else {
            document.body.classList.remove('fullscreen');
        }
    }
    
    document.addEventListener('fullscreenchange', onFullscreenChange);
    document.addEventListener('webkitfullscreenchange', onFullscreenChange);
    document.addEventListener('mozfullscreenchange', onFullscreenChange);
    document.addEventListener('MSFullscreenChange', onFullscreenChange);
    
    // Also check on resize (for F11 fullscreen)
    window.addEventListener('resize', onFullscreenChange);
    
    // Initial check
    onFullscreenChange();
});
