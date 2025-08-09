import React, { useEffect, useRef, useState, useCallback } from 'react';
import { Button } from './ui/button';
import { Card } from './ui/card';
import { Trophy, Pause, Play, RotateCcw } from 'lucide-react';

const FlappyGame = () => {
  const canvasRef = useRef(null);
  const gameLoopRef = useRef(null);
  const soundsRef = useRef({});
  
  const [gameState, setGameState] = useState('menu'); // menu, playing, paused, gameOver
  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState(() => {
    return parseInt(localStorage.getItem('flappyHighScore') || '0');
  });
  
  // Game objects
  const gameObjects = useRef({
    bird: {
      x: 100,
      y: 300,
      velocity: 0,
      size: 30
    },
    pipes: [],
    backgroundX: 0
  });
  
  // Game settings
  const GRAVITY = 0.5;
  const JUMP_FORCE = -8;
  const PIPE_WIDTH = 80;
  const PIPE_GAP = 150;
  const BASE_PIPE_SPEED = 2;
  const CANVAS_WIDTH = 800;
  const CANVAS_HEIGHT = 600;
  
  // Progressive difficulty - speed increases with score
  const getCurrentSpeed = () => {
    return BASE_PIPE_SPEED + Math.floor(score / 5) * 0.5;
  };

  // Initialize sounds
  const initializeSounds = useCallback(() => {
    const audioContext = new (window.AudioContext || window.webkitAudioContext)();
    
    // Create sound effects using Web Audio API
    const createTone = (frequency, duration, type = 'sine') => {
      return () => {
        const oscillator = audioContext.createOscillator();
        const gainNode = audioContext.createGain();
        
        oscillator.connect(gainNode);
        gainNode.connect(audioContext.destination);
        
        oscillator.frequency.setValueAtTime(frequency, audioContext.currentTime);
        oscillator.type = type;
        
        gainNode.gain.setValueAtTime(0.1, audioContext.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.001, audioContext.currentTime + duration);
        
        oscillator.start(audioContext.currentTime);
        oscillator.stop(audioContext.currentTime + duration);
      };
    };
    
    soundsRef.current = {
      flap: createTone(400, 0.1),
      score: createTone(800, 0.2),
      hit: createTone(150, 0.5, 'sawtooth'),
      gameOver: createTone(200, 1.0, 'triangle')
    };
  }, []);

  // Bird jump function
  const jump = useCallback(() => {
    if (gameState === 'playing') {
      gameObjects.current.bird.velocity = JUMP_FORCE;
      soundsRef.current.flap?.();
    }
  }, [gameState]);

  // Event listeners
  useEffect(() => {
    const handleKeyPress = (e) => {
      if (e.key.toLowerCase() === 'd') {
        jump();
      }
      if (e.key === ' ' && gameState === 'menu') {
        startGame();
      }
    };
    
    const handleClick = () => {
      if (gameState === 'playing') {
        jump();
      }
    };
    
    window.addEventListener('keydown', handleKeyPress);
    window.addEventListener('click', handleClick);
    
    return () => {
      window.removeEventListener('keydown', handleKeyPress);
      window.removeEventListener('click', handleClick);
    };
  }, [jump, gameState]);

  // Initialize game
  const startGame = useCallback(() => {
    setGameState('playing');
    setScore(0);
    gameObjects.current = {
      bird: { x: 100, y: 300, velocity: 0, size: 30 },
      pipes: [],
      backgroundX: 0
    };
  }, []);

  const pauseGame = () => setGameState('paused');
  const resumeGame = () => setGameState('playing');
  
  const resetGame = () => {
    setGameState('menu');
    setScore(0);
  };

  // Game logic
  const updateGame = useCallback(() => {
    if (gameState !== 'playing') return;
    
    const { bird, pipes } = gameObjects.current;
    
    // Update bird physics
    bird.velocity += GRAVITY;
    bird.y += bird.velocity;
    
    // Update background (slower scroll for parallax)
    gameObjects.current.backgroundX -= 0.5;
    if (gameObjects.current.backgroundX <= -CANVAS_WIDTH) {
      gameObjects.current.backgroundX = 0;
    }
    
    // Generate pipes (closer together as speed increases)
    const pipeDistance = Math.max(200, 350 - Math.floor(score / 3) * 20);
    if (pipes.length === 0 || pipes[pipes.length - 1].x < CANVAS_WIDTH - pipeDistance) {
      const gapY = Math.random() * (CANVAS_HEIGHT - PIPE_GAP - 100) + 50;
      pipes.push({
        x: CANVAS_WIDTH,
        gapY: gapY,
        passed: false
      });
    }
    
    // Update pipes and check scoring
    const currentSpeed = getCurrentSpeed();
    pipes.forEach((pipe, index) => {
      pipe.x -= currentSpeed;
      
      // Check if bird passed pipe
      if (!pipe.passed && bird.x > pipe.x + PIPE_WIDTH) {
        pipe.passed = true;
        setScore(prev => {
          const newScore = prev + 1;
          if (newScore > highScore) {
            setHighScore(newScore);
            localStorage.setItem('flappyHighScore', newScore.toString());
          }
          return newScore;
        });
        soundsRef.current.score?.();
      }
    });
    
    // Remove off-screen pipes
    gameObjects.current.pipes = pipes.filter(pipe => pipe.x > -PIPE_WIDTH);
    
    // Collision detection
    const checkCollision = () => {
      // Ground and ceiling collision
      if (bird.y + bird.size > CANVAS_HEIGHT || bird.y < 0) {
        return true;
      }
      
      // Pipe collision
      return pipes.some(pipe => {
        const birdLeft = bird.x;
        const birdRight = bird.x + bird.size;
        const birdTop = bird.y;
        const birdBottom = bird.y + bird.size;
        
        const pipeLeft = pipe.x;
        const pipeRight = pipe.x + PIPE_WIDTH;
        
        if (birdRight > pipeLeft && birdLeft < pipeRight) {
          return birdTop < pipe.gapY || birdBottom > pipe.gapY + PIPE_GAP;
        }
        return false;
      });
    };
    
    if (checkCollision()) {
      soundsRef.current.hit?.();
      setTimeout(() => soundsRef.current.gameOver?.(), 100);
      setGameState('gameOver');
    }
  }, [gameState, highScore]);

  // Rendering function
  const render = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    const ctx = canvas.getContext('2d');
    
    // Clear canvas with sky blue background (original colors)
    ctx.fillStyle = '#70C5CE';
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    
    // Draw ground
    ctx.fillStyle = '#DED895';
    ctx.fillRect(0, CANVAS_HEIGHT - 100, CANVAS_WIDTH, 100);
    
    // Draw simple moving clouds
    ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
    for (let i = 0; i < 3; i++) {
      const x = (gameObjects.current.backgroundX + i * 300) % (CANVAS_WIDTH + 100);
      ctx.beginPath();
      ctx.arc(x, 80 + i * 20, 25, 0, Math.PI * 2);
      ctx.arc(x + 25, 80 + i * 20, 35, 0, Math.PI * 2);
      ctx.arc(x + 50, 80 + i * 20, 25, 0, Math.PI * 2);
      ctx.fill();
    }
    
    // Draw bird (original Flappy Bird style)
    const { bird } = gameObjects.current;
    
    ctx.save();
    ctx.translate(bird.x + bird.size/2, bird.y + bird.size/2);
    
    // Rotate bird based on velocity for more realistic flight
    const rotation = Math.max(-0.5, Math.min(0.5, bird.velocity * 0.05));
    ctx.rotate(rotation);
    
    // Draw bird body (round yellow)
    ctx.fillStyle = '#FFD700';
    ctx.beginPath();
    ctx.arc(0, 0, bird.size/2, 0, Math.PI * 2);
    ctx.fill();
    
    // Bird outline
    ctx.strokeStyle = '#FFA500';
    ctx.lineWidth = 2;
    ctx.stroke();
    
    // Draw bird beak
    ctx.fillStyle = '#FF8C00';
    ctx.beginPath();
    ctx.moveTo(bird.size/2 - 5, -3);
    ctx.lineTo(bird.size/2 + 8, 0);
    ctx.lineTo(bird.size/2 - 5, 3);
    ctx.closePath();
    ctx.fill();
    
    // Draw bird eye
    ctx.fillStyle = 'white';
    ctx.beginPath();
    ctx.arc(5, -5, 6, 0, Math.PI * 2);
    ctx.fill();
    
    // Eye pupil
    ctx.fillStyle = 'black';
    ctx.beginPath();
    ctx.arc(7, -3, 3, 0, Math.PI * 2);
    ctx.fill();
    
    // Wing animation based on flap
    if (bird.velocity < 0) {
      ctx.fillStyle = '#FFB347';
      ctx.beginPath();
      ctx.ellipse(-5, 5, 8, 12, Math.PI * 0.2, 0, Math.PI * 2);
      ctx.fill();
    }
    
    ctx.restore();
    
    // Draw pipes (original green color)
    ctx.fillStyle = '#5CB85C';
    
    gameObjects.current.pipes.forEach(pipe => {
      // Top pipe
      ctx.fillRect(pipe.x, 0, PIPE_WIDTH, pipe.gapY);
      // Bottom pipe  
      ctx.fillRect(pipe.x, pipe.gapY + PIPE_GAP, PIPE_WIDTH, CANVAS_HEIGHT - pipe.gapY - PIPE_GAP);
      
      // Pipe caps (wider rectangles at ends)
      ctx.fillStyle = '#4CAF50';
      // Top cap
      ctx.fillRect(pipe.x - 5, pipe.gapY - 30, PIPE_WIDTH + 10, 30);
      // Bottom cap
      ctx.fillRect(pipe.x - 5, pipe.gapY + PIPE_GAP, PIPE_WIDTH + 10, 30);
      
      // Reset color for next pipe
      ctx.fillStyle = '#5CB85C';
    });
  }, []);

  // Game loop
  useEffect(() => {
    const gameLoop = () => {
      updateGame();
      render();
      gameLoopRef.current = requestAnimationFrame(gameLoop);
    };
    
    if (gameState === 'playing') {
      gameLoop();
    } else {
      render();
    }
    
    return () => {
      if (gameLoopRef.current) {
        cancelAnimationFrame(gameLoopRef.current);
      }
    };
  }, [updateGame, render, gameState]);

  // Initialize sounds on component mount
  useEffect(() => {
    initializeSounds();
  }, [initializeSounds]);

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-gradient-to-br from-blue-400 via-purple-500 to-pink-500 p-4">
      <Card className="p-6 bg-white/90 backdrop-blur-sm shadow-2xl">
        <div className="flex justify-between items-center mb-4">
          <div className="flex items-center gap-4">
            <h1 className="text-3xl font-bold bg-gradient-to-r from-yellow-500 to-orange-500 bg-clip-text text-transparent">
              Flappy Bird
            </h1>
            <div className="flex items-center gap-2">
              <Trophy className="text-yellow-500 w-5 h-5" />
              <span className="font-bold">High: {highScore}</span>
            </div>
          </div>
          <div className="text-2xl font-bold text-green-600">
            Score: {score}
          </div>
        </div>
        
        {gameState === 'playing' && (
          <div className="text-center mb-2">
            <span className="text-sm text-gray-600">
              Speed: {getCurrentSpeed().toFixed(1)}x
            </span>
          </div>
        )}
        
        <div className="relative">
          <canvas
            ref={canvasRef}
            width={CANVAS_WIDTH}
            height={CANVAS_HEIGHT}
            className="border-4 border-gray-300 rounded-lg shadow-inner"
            style={{ display: 'block' }}
          />
          
          {gameState === 'menu' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/50 rounded-lg backdrop-blur-sm">
              <h2 className="text-4xl font-bold text-white mb-4">Ready to Fly?</h2>
              <p className="text-white mb-6">Press 'D' key or click to flap!</p>
              <Button onClick={startGame} size="lg" className="bg-gradient-to-r from-green-400 to-blue-500 hover:from-green-500 hover:to-blue-600">
                Start Game
              </Button>
            </div>
          )}
          
          {gameState === 'paused' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/50 rounded-lg backdrop-blur-sm">
              <h2 className="text-4xl font-bold text-white mb-6">Paused</h2>
              <Button onClick={resumeGame} size="lg" className="bg-gradient-to-r from-green-400 to-blue-500">
                <Play className="w-4 h-4 mr-2" />
                Resume
              </Button>
            </div>
          )}
          
          {gameState === 'gameOver' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/50 rounded-lg backdrop-blur-sm">
              <h2 className="text-4xl font-bold text-red-500 mb-4">Game Over!</h2>
              <p className="text-white mb-2">Final Score: {score}</p>
              {score === highScore && (
                <p className="text-yellow-400 mb-4 font-bold">🎉 New High Score! 🎉</p>
              )}
              <div className="flex gap-4">
                <Button onClick={startGame} size="lg" className="bg-gradient-to-r from-green-400 to-blue-500">
                  <RotateCcw className="w-4 h-4 mr-2" />
                  Try Again
                </Button>
                <Button onClick={resetGame} variant="outline" size="lg">
                  Back to Menu
                </Button>
              </div>
            </div>
          )}
        </div>
        
        <div className="flex justify-between items-center mt-4">
          <div className="text-sm text-gray-600">
            Controls: Press 'D' or click to flap
          </div>
          {gameState === 'playing' && (
            <Button onClick={pauseGame} variant="outline" size="sm">
              <Pause className="w-4 h-4" />
            </Button>
          )}
        </div>
      </Card>
    </div>
  );
};

export default FlappyGame;