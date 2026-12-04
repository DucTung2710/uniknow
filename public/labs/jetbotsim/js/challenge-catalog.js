/* Practice missions: geometry and scoring are shared by the simulator and tests. */
(() => {
  'use strict';
  const rect = (x, y, w, h) => ({ x, y, w, h });
  const cone = (x, y, r = 18) => ({ x, y, r, type: 'pylon' });
  const missions = [];
  function mission(lesson, key, name, objective, start, route, obstacles, options = {}) {
    missions.push({ lesson, key, name, objective, start: { x: start[0], y: start[1], angle: start[2] || 0 },
      waypoints: route.map(([x, y], i) => ({ x, y, label: i === route.length - 1 ? 'Đích' : String(i + 1), reached: false })),
      obstacles, maxCollisions: 2, stopSeconds: 0.6, ...options });
  }
  mission('lesson1', 'empty', 'Giao hàng thẳng', 'Chạy qua trạm nhận hàng rồi dừng tại bến giao.', [80,260], [[280,260],[520,260]], [rect(180,140,210,35),rect(180,345,210,35)]);
  mission('lesson1', 'square', 'Góc rẽ nhà kho', 'Rẽ trái tại trạm 1, vượt trạm 2 và dừng ở cửa kho.', [90,410], [[290,410],[290,160],[530,160]], [rect(365,235,95,100),cone(160,210)]);
  mission('lesson1', 'zigzag', 'Ba trạm tiếp tế', 'Lập trình từng chặng từ kho A tới kho B rồi về bến.', [80,400], [[210,400],[210,150],[470,150],[470,390]], [rect(290,245,85,65),cone(90,230)]);
  mission('lesson2', 'free', 'Đỗ xe vào bến', 'Lái qua cửa bến, chỉnh hướng và dừng trong ô đỗ.', [85,130], [[270,130],[480,130],[480,365]], [rect(400,280,25,155),rect(535,280,25,155),rect(425,420,110,20)], {maxCollisions:1});
  mission('lesson2', 'maze_s', 'Giao thư khu phố', 'Giao thư lần lượt ở ba trạm rồi về bưu cục.', [80,100], [[280,100],[530,100],[530,400],[120,400]], [rect(190,205,100,90),rect(370,205,100,90)]);
  mission('lesson2', 'maze_room', 'Cứu hộ hai trạm', 'Đi theo hành lang qua hai trạm cứu hộ rồi tới điểm tập kết.', [85,100], [[270,100],[500,100],[500,420],[100,420]], [rect(180,190,270,110),cone(320,350)]);
  mission('lesson2', 'maze_complex', 'Vận chuyển kho hàng', 'Chuyển hàng quanh giá kệ theo đúng bốn mốc.', [90,430], [[90,140],[320,140],[540,140],[540,410]], [rect(200,250,75,135),rect(370,250,75,135)], {maxCollisions:1});
  mission('lesson3', 'maze', 'Hành lang an toàn', 'Dùng LiDAR kiểm tra khoảng trống, đi qua hai cửa và tới đích.', [80,110], [[280,110],[530,110],[530,400]], [rect(175,225,85,200),rect(365,225,85,200)]);
  mission('lesson3', 'circle', 'Đảo kiểm tra cảm biến', 'Khảo sát đủ bốn trạm quanh đảo trung tâm bằng LiDAR.', [100,100], [[500,100],[530,410],[100,410],[100,100]], [rect(250,210,140,110)], {maxCollisions:1});
  mission('lesson3', 'box', 'Kho hàng nhiều lối', 'Quét khoảng cách và chọn hành lang ngoài các kiện hàng.', [80,420], [[80,110],[320,110],[550,110],[550,420]], [rect(190,225,70,145),rect(370,200,75,140)]);
  mission('lesson3', 'freeroam', 'Cửa thoát so le', 'Qua cửa trên, cửa dưới rồi tới trạm thoát; tránh hai vách ngăn.', [70,100], [[210,100],[210,400],[410,400],[550,400]], [rect(125,205,35,260),rect(320,40,35,230)]);
  mission('lesson4', '1', 'Cổng kiểm tra Camera', 'Đọc tín hiệu camera mô phỏng trước mỗi bước, qua cổng và dừng tại bến.', [90,130], [[300,130],[530,130],[530,390]], [rect(220,235,110,110),cone(400,330)]);
  mission('lesson4', '2', 'Tránh kiện hàng', 'Dùng tín hiệu blocked/free để chọn đường vòng qua ba kiện hàng.', [80,420], [[80,130],[300,130],[540,130],[540,420]], [rect(190,245,70,100),rect(365,230,70,130),cone(315,400)]);
  mission('lesson4', '4', 'Tuần tra sân trường', 'Tự hành bằng phản hồi camera qua đủ các trạm quanh vùng cấm.', [100,110], [[520,110],[520,410],[100,410],[100,110]], [rect(230,220,180,90)], {maxCollisions:1});
  for (const [key, name, rx, ry, roadWidth, laps] of [
    ['1','Vòng chạy khởi động',210,145,80,1],
    ['2','Đường hẹp chính xác',185,155,58,1],
    ['4','Vòng bền hai lượt',225,130,64,2],
  ]) {
    const route = Array.from({length:8*laps}, (_,i) => {
      const a = -Math.PI/2 + (i+1)*Math.PI/4;
      return [320+rx*Math.cos(a),260+ry*Math.sin(a)];
    });
    mission('lesson5',key,name,`Bám giữa làn, qua ${8*laps} mốc theo thứ tự (${laps} vòng) và dừng tại đích. Ra khỏi làn quá 2 giây sẽ phải làm lại.`,
      [320,260-ry],route,[rect(280,220,80,80)],{road:{cx:320,cy:260,rx,ry,roadWidth},maxCollisions:0,maxOffRoadSeconds:2});
  }
  function freshProgress() { return {nextIndex:0,dwell:0,collisions:0,offRoadSeconds:0,failed:false,complete:false}; }
  function advance(m, state, sample, dt) {
    const p = {...state};
    if (p.failed || p.complete || !sample.qualified || sample.manual) return p;
    if (p.collisions > m.maxCollisions) { p.failed=true; return p; }
    const delta = Math.min(0.1, Math.max(0, dt));
    if (m.road) {
      const r=m.road, t=Math.atan2((sample.y-r.cy)/r.ry,(sample.x-r.cx)/r.rx);
      const distance=Math.hypot(sample.x-(r.cx+r.rx*Math.cos(t)),sample.y-(r.cy+r.ry*Math.sin(t)));
      if (distance > r.roadWidth/2) p.offRoadSeconds += delta;
      if (p.offRoadSeconds > m.maxOffRoadSeconds) {p.failed=true;return p;}
    }
    const target=m.waypoints[p.nextIndex];
    if (!target) return p;
    const inTarget=Math.hypot(sample.x-target.x,sample.y-target.y)<28;
    if (p.nextIndex === m.waypoints.length-1) {
      p.dwell=inTarget && Math.abs(sample.speed)<0.025 ? p.dwell+delta : 0;
      if (p.dwell >= m.stopSeconds) {p.nextIndex++;p.complete=true;}
    } else if (inTarget) p.nextIndex++;
    return p;
  }
  function movementCode(m, teacher) {
    const header=`# ${m.name}\n# ${m.objective}\nfrom jetbot import Robot\nimport time\nrobot = Robot()\n`;
    if (m.lesson==='lesson2') return header+`import ipywidgets as widgets\nimport traitlets\ncontroller = widgets.Controller(index=0)\ntraitlets.dlink((controller.axes[1], 'value'), (robot.left_motor, 'value'))\ntraitlets.dlink((controller.axes[3], 'value'), (robot.right_motor, 'value'))\n# Sau khi Chạy, dùng tay cầm ảo để lái qua các mốc và đỗ xe.`;
    if (!teacher) return header+`\n# TODO: Viết lệnh di chuyển hoặc vòng lặp phản hồi cảm biến.\n# Đi qua các mốc theo thứ tự; robot.stop() rồi chờ 0.6 giây tại đích.\n# LiDAR: robot.get_lidar_distance(0)\n# Camera: robot.get_camera_prob_blocked() (tín hiệu mô phỏng)\n# Bám làn: robot.get_road_center_x()\nrobot.stop()`;
    if (m.road) return header+`\n# Code mẫu: phản hồi tâm làn, sau đó dừng để kiểm tra mốc đích.\nfor step in range(${m.waypoints.length*75}):\n    x = robot.get_road_center_x()\n    time.sleep(0.08)\nrobot.stop()\ntime.sleep(1.0)`;
    let x=m.start.x,y=m.start.y,angle=m.start.angle;
    const code=[header];
    for (const target of m.waypoints) {
      const heading=Math.atan2(target.y-y,target.x-x);
      let turn=heading-angle;while(turn>Math.PI)turn-=2*Math.PI;while(turn<-Math.PI)turn+=2*Math.PI;
      if(Math.abs(turn)>.01)code.push(`robot.${turn>0?'right':'left'}(speed=0.3)\ntime.sleep(${(Math.abs(turn)/1.771875).toFixed(3)})\nrobot.stop()`);
      if(m.lesson==='lesson3')code.push('kc = robot.get_lidar_distance(0)\nprint(kc)');
      if(m.lesson==='lesson4')code.push('prob_blocked = robot.get_camera_prob_blocked()\nprint(prob_blocked)');
      code.push(`robot.forward(speed=0.3)\ntime.sleep(${(Math.hypot(target.x-x,target.y-y)/58.32).toFixed(3)})\nrobot.stop()\ntime.sleep(0.7)`);
      x=target.x;y=target.y;angle=heading;
    }
    return code.join('\n\n');
  }
  window.JETBOT_CHALLENGES = {missions,freshProgress,advance,movementCode,width:640,height:520};
})();
