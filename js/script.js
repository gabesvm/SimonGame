// Espera o carregamento completo do DOM
$(document).ready(function(){

  // Verifica se o navegador suporta a Web Audio API
  var AudioContext = window.AudioContext || window.webkitAudioContext || false;

  if(!AudioContext) {
    // Alerta se a API não for suportada
    alert('Seu navegador não suporta Web Audio API. Use Google Chrome ou Firefox.');
  } else {
    // Cria o contexto de áudio
    var audioCtx = new AudioContext();     
    audioCtx.suspend();                     // Pausa o contexto até iniciar o jogo

    // Frequências dos botões: azul, amarelo, vermelho, verde
    var frequencies = [329.63, 261.63, 220, 164.81];

    // Som de erro
    var errOsc = audioCtx.createOscillator(); 
    errOsc.type = 'triangle';                 // Define o tipo de onda como triangular
    errOsc.frequency.value = 110;             // Frequência para o som de erro
    errOsc.start(0.0);                        // Inicia o oscilador

    var errNode = audioCtx.createGain();      // Controla o volume do erro
    errOsc.connect(errNode);                  // Conecta o som ao controle de volume
    errNode.gain.value = 0;                   // Inicia no volume 0 (silenciado)
    errNode.connect(audioCtx.destination);    // Envia o som ao alto-falante

    // Configuração inicial
    var ramp = 0.1;                           // Transição suave do som
    var vol = 0.5;                            // Volume padrão

    var gameStatus = {};                      // Objeto que armazena o estado do jogo

    // Função para resetar o jogo
    gameStatus.reset = function(){
      this.init();                            // Reinicia os valores
      this.strict = false;                    // Modo strict desativado
    }

    // Inicializa variáveis do jogo
    gameStatus.init = function(){
      this.lastPush = $('#0');                // Último botão pressionado
      this.sequence = [];                     // Sequência do computador
      this.tStepInd = 0;                      // Índice de tempo
      this.index = 0;                         // Índice do jogador
      this.count = 0;                         // Quantidade de passos
      this.lock = false;                      // Trava o jogo enquanto anima
    };

    // Cria os osciladores (sons) para cada botão
    var oscillators = frequencies.map(function(frq){
      var osc = audioCtx.createOscillator();  // Cria um novo som
      osc.type = 'sine';                      // Tipo de onda senoidal
      osc.frequency.value = frq;              // Define a frequência
      osc.start(0.0);                         // Inicia o som
      return osc;                             // Retorna o som criado
    });

    // Cria os controladores de volume para os sons
    var gainNodes = oscillators.map(function(osc){
      var g = audioCtx.createGain();          // Cria o controle de volume
      osc.connect(g);                         // Conecta o som ao volume
      g.connect(audioCtx.destination);        // Envia o som para o alto-falante
      g.gain.value = 0;                       // Inicia no mudo
      return g;
    });

    // Toca o som de acerto para o botão correspondente
    function playGoodTone(num){
      gainNodes[num].gain.linearRampToValueAtTime(vol, audioCtx.currentTime + ramp);
      gameStatus.currPush = $('#'+num);       // Seleciona o botão correspondente
      gameStatus.currPush.addClass('light');  // Adiciona efeito de brilho
    };

    // Para todos os sons de acerto
    function stopGoodTones(){
      if(gameStatus.currPush)
        gameStatus.currPush.removeClass('light'); // Remove o efeito de brilho

      gainNodes.forEach(function(g){
        g.gain.linearRampToValueAtTime(0, audioCtx.currentTime + ramp); // Abaixa o volume suavemente
      });

      gameStatus.currPush = undefined;
      gameStatus.currOsc = undefined;
    };

    // Toca o som de erro
    function playErrTone(){
      errNode.gain.linearRampToValueAtTime(vol, audioCtx.currentTime + ramp);
    };

    // Para o som de erro
    function stopErrTone(){
      errNode.gain.linearRampToValueAtTime(0, audioCtx.currentTime + ramp);
    };

    // Inicia o jogo
    function gameStart(){
      audioCtx.resume();                      // Retoma o contexto de áudio
      resetTimers();                          // Limpa timers antigos
      stopGoodTones();                        // Para sons antigos
      stopErrTone();
      $('.count').text('--').removeClass('led-off'); // Reseta display
      flashMessage('--',1);                   // Pisca o display com --
      gameStatus.init();                      // Inicializa o jogo
      addStep();                              // Adiciona o primeiro passo
    }

    // Define o tempo de cada passo baseado na dificuldade
    function setTimeStep(num){
      var tSteps = [1250 , 1000 , 750, 500 ];
      if (num < 4) return tSteps[0];
      if (num < 8) return tSteps[1];
      if (num < 12) return tSteps[2];
      return tSteps[3];
    }

    // Mostra erro e reinicia ou repete sequência
    function notifyError(pushObj){
      gameStatus.lock = true;                 // Trava os botões
      $('.push').removeClass('clickable').addClass('unclickable');
      playErrTone();                          // Toca o som de erro

      if(pushObj)
        pushObj.addClass('light');            // Mostra brilho no botão errado

      gameStatus.toHndl = setTimeout(function(){
        stopErrTone();                        // Para som de erro
        if(pushObj)
          pushObj.removeClass('light');       // Remove brilho do botão

        gameStatus.toHndlSt = setTimeout(function(){
          if(gameStatus.strict)
            gameStart();                      // Reinicia se modo strict
          else
            playSequence();                   // Repete a sequência atual
        },1000);
      },1000);

      flashMessage('!!',2);                   // Mostra erro no display
    };

    // Mostra a animação de vitória
    function notifyWin(){
      var cnt = 0;
      var last = gameStatus.lastPush.attr('id');
      gameStatus.seqHndl = setInterval(function(){
        playGoodTone(last);                   // Pisca o último botão
        gameStatus.toHndl = setTimeout(stopGoodTones,80);
        cnt++;
        if(cnt === 8){
          clearInterval(gameStatus.seqHndl);  // Para após 8 piscadas
        }
      },160);
      flashMessage('**',2);                   // Mostra vitória no display
    }

    // Faz o display piscar com texto
    function flashMessage(msg,times){
      $('.count').text(msg);                  // Mostra mensagem
      var lf = function(){
        $('.count').addClass('led-off');      // Apaga display
        gameStatus.toHndlFl = setTimeout(function(){
          $('.count').removeClass('led-off'); // Acende novamente
        },250);
      };
      var cnt = 0;
      lf();
      gameStatus.flHndl = setInterval(function(){
        lf();
        cnt++;
        if(cnt === times)
          clearInterval(gameStatus.flHndl);
      },500)
    };

    // Atualiza o contador no display
    function displayCount(){
      var p = (gameStatus.count < 10) ? '0' : '';
      $('.count').text(p+(gameStatus.count+'')); // Exibe número com 2 dígitos
    }

    // Toca a sequência de cores
    function playSequence(){
      var i = 0;
      gameStatus.index = 0;                   // Reinicia índice do jogador
      gameStatus.seqHndl = setInterval(function(){
        displayCount();                       // Mostra o número atual
        gameStatus.lock = true;
        playGoodTone(gameStatus.sequence[i]); // Toca a cor correspondente
        gameStatus.toHndl = setTimeout(stopGoodTones,gameStatus.timeStep/2 - 10);
        i++;

        if(i === gameStatus.sequence.length){
          clearInterval(gameStatus.seqHndl);
          $('.push').removeClass('unclickable').addClass('clickable');
          gameStatus.lock = false;

          gameStatus.toHndl = setTimeout(notifyError, 5 * gameStatus.timeStep);
        }
      }, gameStatus.timeStep);
    };

    // Adiciona um novo passo à sequência
    function addStep(){
      gameStatus.timeStep = setTimeStep(gameStatus.count++); // Aumenta dificuldade
      gameStatus.sequence.push(Math.floor(Math.random()*4)); // Gera número aleatório
      gameStatus.toHndl = setTimeout(playSequence, 500);
    };

    // Reseta todos os timers
    function resetTimers(){
      clearInterval(gameStatus.seqHndl);
      clearInterval(gameStatus.flHndl);
      clearTimeout(gameStatus.toHndl);
      clearTimeout(gameStatus.toHndlFl);
      clearTimeout(gameStatus.toHndlSt);
    };

    // Quando o jogador clica em uma cor
    function pushColor(pushObj){
      if(!gameStatus.lock) {
        clearTimeout(gameStatus.toHndl); // Cancela o tempo de erro
        var pushNr = pushObj.attr('id');

        if(pushNr == gameStatus.sequence[gameStatus.index]
           && gameStatus.index < gameStatus.sequence.length){

          playGoodTone(pushNr);               // Som e brilho
          gameStatus.lastPush = pushObj;
          gameStatus.index++;

          if(gameStatus.index < gameStatus.sequence.length){
            gameStatus.toHndl = setTimeout(notifyError, 5 * gameStatus.timeStep);
          } else if (gameStatus.index == 20){
            $('.push').removeClass('clickable').addClass('unclickable');
            gameStatus.toHndl = setTimeout(notifyWin, gameStatus.timeStep);
          } else {
            $('.push').removeClass('clickable').addClass('unclickable');
            addStep();                        // Próxima rodada
          }
        } else {
          $('.push').removeClass('clickable').addClass('unclickable');
          notifyError(pushObj);               // Jogada errada
        }
      }
    }

    // Evento de clique nos botões de cor
    $('.push').mousedown(function(){
      pushColor($(this));
    });

    // Para o som ao soltar qualquer botão
    $('*').mouseup(function(e){
      e.stopPropagation();
      if(!gameStatus.lock)
        stopGoodTones();
    });

    // Alterna o modo strict
    function toggleStrict(){
      $('#mode-led').toggleClass('led-on');
      gameStatus.strict = !gameStatus.strict;
    }

    // Liga/desliga o jogo
    $('.sw-slot').click(function(){
      $('#pwr-sw').toggleClass('sw-on');

      if($('#pwr-sw').hasClass('sw-on')==false){
        // Desliga o jogo
        gameStatus.reset();
        $('.count').text('--').addClass('led-off');
        $('#mode-led').removeClass('led-on');
        $('.push').removeClass('clickable').addClass('unclickable');
        $('#start').off('click');
        $('#mode').off('click');
        $('.btn').removeClass('unclickable').addClass('clickable');
        resetTimers();
        stopGoodTones();
        stopErrTone();
      } else {
        // Liga o jogo
        $('.btn').removeClass('unclickable').addClass('clickable');
        $('.count').removeClass('led-off');
        $('#start').click(gameStart);
        $('#mode').click(toggleStrict);
      }
    });

    gameStatus.reset(); // Inicia com o jogo desligado

  }
});
