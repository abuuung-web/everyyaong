-- 정식 분류 "치즈태비"를 "치즈화이트"(치즈에 흰 얼룩)로 바꾼다.
-- 같은 이름의 제안이 검토를 기다리고 있으면 정식 분류로 받아들인 것으로 보고 지운다.
-- 이미 올라온 글의 외형은 외래 키(on update cascade)를 따라 함께 바뀐다.
delete from public.coats where name = '치즈화이트' and not official;
update public.coats set name = '치즈화이트' where name = '치즈태비';
